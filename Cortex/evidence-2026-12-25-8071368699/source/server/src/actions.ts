// Cortex Signal Dashboard — paper/demo only, inside Muse. No execution, no
// real money, no paid data. Live FX from Yahoo Finance free chart/spark JSON
// (same upstream family as the existing quotex_platform yfinance engine).
// Signal rule = existing engine decide(): SMA20/50, EMA12/26, MACD hist, RSI14.
// OTC: no authorized source -> DATA UNAVAILABLE, never fabricated.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import * as schema from "./schema";

// ---------- Pair catalog: only pairs verified live in the build probe ----------
// 274 candidates probed 2026-12-24; 188 returned live price + closes.
// The 86 that returned nothing usable are excluded below.
const MAJORS = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"];
const OTHERS = ["SGD","HKD","MXN","ZAR","TRY","PLN","SEK","NOK","DKK","CZK","HUF","ILS","THB","INR","KRW","BRL","CNY","TWD","IDR","MYR","PHP","AED","SAR","QAR","KWD","PKR","BDT","VND","CLP","COP","PEN","ARS","RON","BGN","HRK","ISK","KES","NGN","EGP","MAD","UAH"];
const EXCLUDED = new Set(["USDBRL","USDIDR","USDSAR","USDQAR","USDKWD","USDPKR","USDBDT","USDVND","USDCLP","USDCOP","USDARS","USDRON","USDBGN","USDHRK","USDISK","USDKES","USDNGN","USDEGP","USDUAH","EURBRL","EURQAR","EURKWD","EURVND","EURCLP","EURARS","EURBGN","EURHRK","EURISK","EURKES","EURNGN","EURUAH","GBPBRL","GBPSAR","GBP QAR".replace(" ",""),"GBPKWD","GBPVND","GBPCLP","GBPARS","GBPBGN","GBPHRK","GBPISK","GBPKES","GBP NGN".replace(" ",""),"GBPUAH","BRLJPY","SARJPY","QARJPY","KWDJPY","VNDJPY","CLPJPY","ARSJPY","BGNJPY","HRKJPY","ISKJPY","KESJPY","NGNJPY","MADJPY","UAHJPY","AUDBRL","AUDSAR","AUDQAR","AUDKWD","AUDBDT","AUDVND","AUDCLP","AUDARS","AUDRON","AUDBGN","AUDHRK","AUDISK","AUDKES","AUDNGN","AUDUAH","CHFBRL","CHFSAR","CHFQAR","CHFKWD","CHFVND","CHFCLP","CHFARS","CHFBGN","CHFHRK","CHFISK","CHFKES","CHFNGN","CHFUAH"]);

function buildCatalog(): { pair: string; category: "Major" | "Minor" | "Exotic" }[] {
  const pairs: string[] = [];
  const add = (p: string) => { if (!pairs.includes(p) && !EXCLUDED.has(p)) pairs.push(p); };
  for (const c of [...MAJORS.slice(1), ...OTHERS]) {
    add(["EUR", "GBP", "AUD", "NZD"].includes(c) ? `${c}USD` : `USD${c}`);
  }
  const order = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"];
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) add(`${order[i]}${order[j]}`);
  for (const base of ["EUR", "GBP", "JPY", "AUD", "CHF"])
    for (const c of OTHERS) add(base === "JPY" ? `${c}JPY` : `${base}${c}`);
  return pairs.map((pair) => {
    const a = pair.slice(0, 3), b = pair.slice(3);
    const category = (a === "USD" || b === "USD") && MAJORS.includes(a) && MAJORS.includes(b)
      ? "Major" as const
      : MAJORS.includes(a) && MAJORS.includes(b) ? "Minor" as const : "Exotic" as const;
    return { pair, category };
  });
}
const CATALOG = buildCatalog();
const CATALOG_MAP = new Map(CATALOG.map((c) => [c.pair, c.category]));

const horizonSchema = z.union([z.literal(1), z.literal(5), z.literal(15), z.literal(30), z.literal(60)]);
const rangeFor = (h: number) => (h === 1 ? "1d" : h <= 15 ? "5d" : "1mo");
// Freshness gate (owner order 2026-12-24, diagnosis-backed): signals whose
// feed was >15s old at record time won only ~21% decided (11W/38L in the
// 290-signal sample) vs 38.6% at <=5s. 1m suppresses above 30s; longer
// horizons scale sub-linearly. Stale => WAIT, never a signal.
const STALE_LIMITS: Record<number, number> = { 1: 30, 5: 60, 15: 120, 30: 180, 60: 300 };
const staleLimitSec = (h: number) => STALE_LIMITS[h] ?? 30;
const CACHE_MS = 20_000;

// ---------- Market status: scheduled closure/holiday vs feed failure ----------
// Reviewer order 2026-12-25: V3 stays the frozen reference, NO new strategy
// version. Dual Yahoo hosts are redundancy, not independent sources.
// Per instrument, distinguish (a) scheduled FX weekend closure, (b) fixed-date
// holiday thinness for either currency, (c) stale feed while the market should
// be open (feed-failure suspect), (d) incomplete/non-monotonic candles and
// (e) invalid (future/missing) source timestamps. Anything not OPEN_FRESH
// is WAIT, including fresh holiday-thin (manager 8065471560: holiday-thin
// signals must not be recorded as tradable); freshness gates NOT loosened.
// Holiday set is deliberately only fixed-date, widely observed closures/thin
// days; movable holidays are not guessed — a stale feed then reads as
// feed-failure suspect, which is the conservative label.
export type MarketStatus =
  | "OPEN_FRESH" | "OPEN_HOLIDAY_THIN_FRESH" | "SCHEDULED_CLOSED_WEEKEND"
  | "SCHEDULED_HOLIDAY_THIN_STALE" | "OPEN_STALE_FEED_FAILURE_SUSPECT"
  | "INCOMPLETE_CANDLES" | "TIMESTAMP_INVALID" | "DATA_UNAVAILABLE";
const HOLIDAY_THIN: Record<string, { label: string; currencies: string[] | "ALL" }> = {
  "01-01": { label: "New Year's Day", currencies: "ALL" },
  "12-24": { label: "Christmas Eve (early/thin)", currencies: ["EUR","GBP","CHF","SEK","NOK","DKK","PLN","CZK","HUF","AUD","NZD","CAD","USD"] },
  "12-25": { label: "Christmas Day", currencies: "ALL" },
  "12-26": { label: "Boxing Day / St Stephen's Day", currencies: ["GBP","AUD","NZD","CAD","CHF","EUR","DKK","SEK","NOK","PLN","CZK","HUF","ZAR","HKD","SGD"] },
  "12-31": { label: "New Year's Eve (early/thin)", currencies: ["EUR","GBP","CHF","SEK","NOK","DKK","PLN","CZK","HUF","AUD","NZD","JPY"] },
  "07-04": { label: "US Independence Day", currencies: ["USD"] },
};
export function holidayForPair(pair: string, now: number): string | null {
  const d = new Date(now);
  const key = `${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`;
  const h = HOLIDAY_THIN[key];
  if (!h) return null;
  if (h.currencies === "ALL") return h.label;
  return h.currencies.includes(pair.slice(0,3)) || h.currencies.includes(pair.slice(3)) ? h.label : null;
}
// Spot FX week: opens Sun 17:00 New York, closes Fri 17:00 New York.
export function isFxWeekendClosed(now: number): boolean {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false }).formatToParts(now);
  const wd = parts.find((x)=>x.type==="weekday")?.value ?? "";
  const hour = Number(parts.find((x)=>x.type==="hour")?.value ?? 0) % 24;
  return wd === "Sat" || (wd === "Fri" && hour >= 17) || (wd === "Sun" && hour < 17);
}
export function classifyMarket(input: {
  pair: string; feedTs: number | null; error: string | null;
  candleComplete?: boolean | null; now: number; horizon: number;
}): { status: MarketStatus; label: string; reason: string; sourceAgeSec: number | null; tradable: boolean; holiday: string | null } {
  const { pair, feedTs, error, now, horizon } = input;
  const holiday = holidayForPair(pair, now);
  const closed = isFxWeekendClosed(now);
  const age = feedTs ? (now - feedTs) / 1000 : null;
  const mk = (status: MarketStatus, label: string, reason: string, tradable=false) =>
    ({ status, label, reason, sourceAgeSec: age === null ? null : Math.round(age*10)/10, tradable, holiday });
  if (feedTs !== null && feedTs > now + 60_000)
    return mk("TIMESTAMP_INVALID", "Timestamp invalid", `Source timestamp is ${Math.round((feedTs-now)/1000)}s in the future — WAIT, never trusted.`);
  if (closed)
    return mk("SCHEDULED_CLOSED_WEEKEND", "Market closed (weekend)", "Scheduled FX weekend closure (Fri 17:00–Sun 17:00 New York) — WAIT; stale prices are expected, not a feed failure.");
  if (error || feedTs === null || age === null)
    return holiday
      ? mk("SCHEDULED_HOLIDAY_THIN_STALE", "Holiday thin / no data", `${holiday}: no usable source timestamp for this pair — WAIT. Scheduled holiday thinness, not proven feed failure.`)
      : mk("DATA_UNAVAILABLE", "Data unavailable", "No usable source timestamp while the FX market should be open — WAIT (feed failure / no series).");
  if (age > staleLimitSec(horizon))
    return holiday
      ? mk("SCHEDULED_HOLIDAY_THIN_STALE", "Holiday thin — stale", `${holiday}: source is ${Math.round(age)}s old (limit ${staleLimitSec(horizon)}s) — WAIT. Scheduled holiday thinness; freshness gate not loosened.`)
      : mk("OPEN_STALE_FEED_FAILURE_SUSPECT", "Stale — feed failure suspect", `Market should be open but source is ${Math.round(age)}s old (limit ${staleLimitSec(horizon)}s) — WAIT. Treat as feed failure until a fresh timestamp proves otherwise.`);
  if (input.candleComplete !== true) // unknown completeness (pre-audit cached scan) also forces WAIT
    return mk("INCOMPLETE_CANDLES", "Incomplete candles", "Fresh tick but completed-candle series is incomplete/non-monotonic/too short — WAIT; indicators are not trusted.");
  return holiday
    ? mk("OPEN_HOLIDAY_THIN_FRESH", "Holiday thin — fresh", `${holiday}: source fresh (${Math.round(age)}s) but liquidity is holiday-thin — WAIT, no tradable signal recorded.`)
    : mk("OPEN_FRESH", "Market open — fresh", `Source fresh (${Math.round(age)}s, limit ${staleLimitSec(horizon)}s) with complete candles.`, true);
}
// Candle completeness: >=55 completed, strictly increasing aligned stamps,
// last completed candle ended within 2 bars. Gaps older than that (weekend /
// holiday) do not fail completeness; a missing recent candle does.
export function candleCompleteness(stampsSec: number[], horizon: number, nowMs: number) {
  const barSec = horizon * 60, nowSec = nowMs / 1000;
  const completed = stampsSec.filter((ts) => ts % barSec === 0 && ts + barSec <= nowSec);
  const monotonic = completed.every((ts, i) => i === 0 || ts > (completed[i-1] ?? -Infinity));
  const lastCandleTs = completed.length ? (completed[completed.length-1] ?? 0) * 1000 : null;
  const recentGap = lastCandleTs === null || nowSec - ((lastCandleTs/1000) + barSec) > 2 * barSec;
  const complete = completed.length >= 55 && monotonic && !recentGap;
  return { completedCount: completed.length, lastCandleTs, complete,
    reason: complete ? "complete" : completed.length < 55 ? `only ${completed.length} completed candles (<55)`
      : !monotonic ? "non-monotonic candle timestamps" : "most recent completed candle is missing/stale" };
}

function requireOwner(ctx: Ctx) {
  if (!ctx.viewer?.isOwner) throw new Error("Owner only.");
}

// ---------- Indicators (port of quotex_platform/app/engine.py) ----------
function emaSeries(values: number[], span: number): number[] {
  const k = 2 / (span + 1);
  const out: number[] = [];
  let prev = values[0] ?? 0;
  values.forEach((v, i) => { prev = i === 0 ? v : v * k + prev * (1 - k); out.push(prev); });
  return out;
}
const last = (a: number[]) => a[a.length - 1] ?? NaN;
const sma = (a: number[], n: number) => a.slice(-n).reduce((s, v) => s + v, 0) / Math.min(n, a.length);

function rsi14(closes: number[]): number {
  const n = 14, alpha = 1 / n;
  let gain = 0, loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    gain = Math.max(d, 0) * alpha + gain * (1 - alpha);
    loss = Math.max(-d, 0) * alpha + loss * (1 - alpha);
  }
  if (loss === 0) return gain > 0 ? 100 : 50;
  return 100 - 100 / (1 + gain / loss);
}

type SignalResult = {
  signal: "UP" | "DOWN" | "WAIT"; score: number | null; confidence: number | null;
  risk: string; explanation: string;
  indicators: { sma20: number; sma50: number; ema12: number; ema26: number; rsi14: number; macdHist: number; points: number } | null;
};

// STRATEGY VERSION v3-meanrev (2026-12-24, documented hypothesis, paper test):
// The momentum rule was systematically anti-predictive: pre-fix 1m sample
// 74W/135L = 35.4% decided (Wilson 95% CI 29.2-42.1, excludes 50%), and the
// post-fix 5m holdout opened 0W/10L/6P in the 306-row export (all 16 recorded
// in 3 scans inside 3.5 minutes, so one correlated regime, not 10 independent
// bets). Entry feed age was fresh (0.9-9.4s) and labels were arithmetically
// correct, so the defect is direction/timing, not data plumbing: lagging
// trend confluence on completed candles fires after the move, and price
// reverts over the next horizon (median signed move -3.2bp against signal).
// v3 therefore FADES the exact same confluence event (same gates, opposite
// direction) as an explicit versioned paper test. This is a hypothesis to be
// judged on >=100 decided v3 signals with the shadow-flip counterfactual
// shown in Admin; it is NOT a proven edge and NOT APPROVED for real money.
export const STRATEGY_VERSION = "v3-meanrev-2026-12-24";

function decide(closesRaw: number[]): SignalResult {
  const closes = closesRaw.filter((c) => Number.isFinite(c) && c > 0).slice(-200);
  if (closes.length < 55) {
    return { signal: "WAIT", score: null, confidence: null, risk: "unknown",
      explanation: `Insufficient real data points (${closes.length} < 55) — WAIT.`, indicators: null };
  }
  const ema12 = last(emaSeries(closes, 12)), ema26 = last(emaSeries(closes, 26));
  const macdLine = emaSeries(closes, 12).map((v, i) => v - (emaSeries(closes, 26)[i] ?? v));
  const macdHist = last(macdLine) - last(emaSeries(macdLine, 9));
  const ind = { sma20: sma(closes, 20), sma50: sma(closes, 50), ema12, ema26,
    rsi14: rsi14(closes), macdHist, points: closes.length };
  let score = 0; const reasons: string[] = [];
  if (ind.sma20 > ind.sma50) { score++; reasons.push("SMA20>SMA50"); } else { score--; reasons.push("SMA20<=SMA50"); }
  if (ind.ema12 > ind.ema26) { score++; reasons.push("EMA12>EMA26"); } else { score--; reasons.push("EMA12<=EMA26"); }
  if (ind.macdHist > 0) { score++; reasons.push("MACD hist>0"); } else { score--; reasons.push("MACD hist<=0"); }
  if (ind.rsi14 >= 70) { score--; reasons.push(`RSI ${ind.rsi14.toFixed(1)} overbought`); }
  else if (ind.rsi14 <= 30) { score++; reasons.push(`RSI ${ind.rsi14.toFixed(1)} oversold`); }
  else reasons.push(`RSI ${ind.rsi14.toFixed(1)} neutral`);
  const confidence = Math.round(Math.min(0.5 + Math.abs(score) * 0.1, 0.85) * 100) / 100;
  // Stronger confluence (owner order 2026-12-24). Diagnosis: score +-2 and
  // +-3 did not discriminate (33-37% decided wins for both), because the
  // three trend votes are lagging and fire after the move. A signal now also
  // needs independent confirmation, else WAIT: price on the trend side of
  // SMA20, RSI in the directional zone (not extreme), 5-bar momentum in the
  // signal direction, and a live volatility floor (dead pairs produced the
  // 11% exact-price draws). Hypothesis, not a tuned fit: post-change signals
  // are the chronological holdout; no improvement is claimed until >=100
  // decided holdout signals exist.
  const price = closes[closes.length - 1] ?? 0;
  const mom5 = price - (closes[closes.length - 6] ?? price);
  const rets = closes.slice(-21).slice(1).map((c, i) => Math.abs(Math.log(c / (closes[closes.length - 21 + i] ?? c))) * 10000);
  const avgMoveBps = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  let signal: "UP" | "DOWN" | "WAIT" = score >= 3 ? "UP" : score <= -3 ? "DOWN" : "WAIT";
  if (signal === "WAIT" && Math.abs(score) === 2) reasons.push("score +-2 alone is not confluence; WAIT");
  if (signal !== "WAIT") {
    const up = signal === "UP";
    const gates: [boolean, string][] = [
      [up ? price > ind.sma20 : price < ind.sma20, "price vs SMA20"],
      [up ? ind.rsi14 > 50 && ind.rsi14 < 70 : ind.rsi14 < 50 && ind.rsi14 > 30, "RSI directional zone"],
      [up ? mom5 > 0 : mom5 < 0, "5-bar momentum"],
      [avgMoveBps >= 0.2, `volatility floor (${avgMoveBps.toFixed(2)}bp/bar)`],
    ];
    const failed = gates.filter(([ok]) => !ok).map(([, name]) => name);
    if (failed.length) { reasons.push(`confluence failed: ${failed.join(", ")}; WAIT`); signal = "WAIT"; }
    else {
      reasons.push("confluence: price/SMA20 + RSI zone + momentum + volatility all agree");
      // v3 mean-reversion fade (see STRATEGY_VERSION note): the momentum
      // direction lost systematically, so the displayed/recorded direction
      // is the opposite of the trend confluence. Score keeps its trend sign
      // so segments stay interpretable (score +3 faded to DOWN, -3 to UP).
      reasons.push(`v3 mean-reversion fade: trend ${signal} faded to ${signal === "UP" ? "DOWN" : "UP"} (paper test, NOT APPROVED)`);
      signal = signal === "UP" ? "DOWN" : "UP";
    }
  }
  const risk = ind.rsi14 >= 70 || ind.rsi14 <= 30 ? "high" : Math.abs(score) === 2 ? "medium" : "low";
  return { signal, score, confidence, risk, explanation: `${reasons.join("; ")} (score ${score})`, indicators: ind };
}

// ---------- SHADOW strong-signal tracker (parallel, paper only) ----------
// Owner order 2026-12-24: "Make it strong. Keep v3 frozen audit untouched."
// v3 decide(), recordHistory() and signal_history are NOT changed by this
// tracker. Shadow is a stricter SUBSET of the same v3 faded-direction event,
// recorded in its own shadow_signals table with its own win/loss stats and
// export, so the two audits can be compared without ever being mixed.
// Extra gates beyond v3 (hypothesis, not a tuned fit; judged only after
// >=100 decided shadow signals, no edge claimed before that):
//   - Major/Minor pairs only (28 pairs); exotics excluded entirely
//     (exotics were 216/290 of the pre-fix sample at 33.8% decided wins and
//     produced the exact-price draws).
//   - 5m horizon only (same horizon as the frozen v3 audit, so the subset
//     comparison is like-for-like).
//   - Feed age <= 15s at record time (v3 allows 60s at 5m; in the 290-signal
//     sample, feed age >15s decided at ~21% wins vs 38.6% at <=5s).
//   - RSI deeper into the directional zone but not extreme
//     (trend UP: 55-68; trend DOWN: 32-45; v3 allows 50-70 / 30-50).
//   - Price extended from SMA20 in the trend direction by 2-40bp
//     (a real extension to fade, not a news spike).
//   - 5-bar momentum >= 1.5bp in the trend direction (v3: any positive),
//     with at least 3 of the last 5 close-to-close moves in that direction.
//   - Volatility floor 0.5bp/bar average move (v3: 0.2bp/bar).
//   - EMA12/EMA26 separation >= 0.8bp in the trend direction.
// Direction stays the v3 fade (trend UP -> signal DOWN): shadow tests
// whether stricter selection of the SAME hypothesis does better; it does
// not silently flip direction again. Paper/demo only, NOT APPROVED.
export const SHADOW_STRATEGY_VERSION = "shadow-strong-v1-2026-12-24";
export const SHADOW_FILTERS = {
  horizonMin: 5,
  categories: ["Major", "Minor"] as const,
  maxFeedAgeSec: 15,
  rsiTrendUp: [55, 68] as const,
  rsiTrendDown: [32, 45] as const,
  sma20DistanceBps: [2, 40] as const,
  momentum5BpsMin: 1.5,
  momentumMovesMin: 3,
  volatilityBpsMin: 0.5,
  emaSeparationBpsMin: 0.8,
};

type ShadowInput = {
  pair: string; category: string; horizon: number; feedAgeSec: number | null;
  v3Signal: "UP" | "DOWN" | "WAIT"; score: number | null; closes: number[];
};
type ShadowDecision = {
  qualifies: boolean; trendSignal: "UP" | "DOWN" | null;
  failed: string[]; metrics: Record<string, number> | null;
};

function shadowDecision(input: ShadowInput): ShadowDecision {
  const failed: string[] = [];
  if (input.horizon !== SHADOW_FILTERS.horizonMin) failed.push(`horizon ${input.horizon}m is not 5m`);
  if (!(SHADOW_FILTERS.categories as readonly string[]).includes(input.category))
    failed.push(`${input.category} pair excluded (Major/Minor only)`);
  if (input.feedAgeSec === null || input.feedAgeSec > SHADOW_FILTERS.maxFeedAgeSec)
    failed.push(`feed age ${input.feedAgeSec === null ? "unknown" : input.feedAgeSec.toFixed(1) + "s"} > 15s`);
  if (input.v3Signal === "WAIT") failed.push("no v3 confluence signal to strengthen");
  if (input.score === null || Math.abs(input.score) !== 3) failed.push("score is not +-3");
  const closes = input.closes.filter((c) => Number.isFinite(c) && c > 0).slice(-200);
  if (closes.length < 55) failed.push(`insufficient completed closes (${closes.length} < 55)`);
  if (failed.length || input.v3Signal === "WAIT") return { qualifies: false, trendSignal: null, failed, metrics: null };

  // v3 signal is the fade; the trend being faded is its opposite.
  const trendSignal = input.v3Signal === "UP" ? "DOWN" as const : "UP" as const;
  const dir = trendSignal === "UP" ? 1 : -1;
  const price = closes[closes.length - 1] ?? 0;
  const bps = (diff: number) => (diff / price) * 10_000;
  const sma20 = sma(closes, 20);
  const ema12 = last(emaSeries(closes, 12)), ema26 = last(emaSeries(closes, 26));
  const rsi = rsi14(closes);
  const distBps = dir * bps(price - sma20);
  const mom5Bps = dir * bps(price - (closes[closes.length - 6] ?? price));
  const lastMoves = closes.slice(-6).slice(1).map((c, i) => c - (closes[closes.length - 6 + i] ?? c));
  const movesWithTrend = lastMoves.filter((m) => dir * m > 0).length;
  const rets = closes.slice(-21).slice(1).map((c, i) => Math.abs(Math.log(c / (closes[closes.length - 21 + i] ?? c))) * 10000);
  const avgMoveBps = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const emaSepBps = dir * bps(ema12 - ema26);
  const [rsiLo, rsiHi] = trendSignal === "UP" ? SHADOW_FILTERS.rsiTrendUp : SHADOW_FILTERS.rsiTrendDown;
  if (rsi < rsiLo || rsi > rsiHi) failed.push(`RSI ${rsi.toFixed(1)} outside strong zone ${rsiLo}-${rsiHi}`);
  if (distBps < SHADOW_FILTERS.sma20DistanceBps[0] || distBps > SHADOW_FILTERS.sma20DistanceBps[1])
    failed.push(`SMA20 extension ${distBps.toFixed(2)}bp outside 2-40bp`);
  if (mom5Bps < SHADOW_FILTERS.momentum5BpsMin) failed.push(`5-bar momentum ${mom5Bps.toFixed(2)}bp < 1.5bp`);
  if (movesWithTrend < SHADOW_FILTERS.momentumMovesMin) failed.push(`only ${movesWithTrend}/5 moves with trend`);
  if (avgMoveBps < SHADOW_FILTERS.volatilityBpsMin) failed.push(`volatility ${avgMoveBps.toFixed(2)}bp/bar < 0.5bp/bar`);
  if (emaSepBps < SHADOW_FILTERS.emaSeparationBpsMin) failed.push(`EMA separation ${emaSepBps.toFixed(2)}bp < 0.8bp`);
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    qualifies: failed.length === 0,
    trendSignal,
    failed,
    metrics: {
      rsi14: round2(rsi), sma20DistanceBps: round2(distBps), momentum5Bps: round2(mom5Bps),
      movesWithTrend, avgMoveBps: round2(avgMoveBps), emaSeparationBps: round2(emaSepBps),
      feedAgeSec: round2(input.feedAgeSec ?? -1),
    },
  };
}

// ---------- SHADOW v4 quality-gate tracker (parallel, paper only) ----------
// Segment analysis 2026-12-24 (DATA-ANALYSIS.md; v3 settled 149:
// 64W/67L/18D = 48.9% decided, Wilson 95% CI 40.5-57.3; shadow-strong
// settled 34: 12W/18L/4D = 40.0%, CI 24.6-57.7). No segment was defensibly
// different: category identical (Exotic 48.8% n=86 decided, Minor 48.8%
// n=43), direction UP 53.3% (n=30) vs DOWN 47.5% (n=101) with widely
// overlapping CIs, score is collinear with direction (only +-3 fires), and
// all data is one afternoon (13:06-16:36 Dubai) so hour segments are one
// regime, not a time-of-day effect. The one eye-catching bucket, feed age
// 15-30s at 70.4% (19W/8L), is fully confounded: 32/32 exotic, 13/32 just
// CHFZAR+HKDJPY — a pair effect, not a feed-age effect, and the earlier
// 290-signal sample showed stale feeds losing. Chasing it would be
// overfitting; v4 does NOT prefer stale feeds.
// Defensible deficiencies v4 addresses as a quality gate (hypothesis
// UNPROVEN, judged only after >=100 decided v4 signals):
//   - Draws were 18/149 settled v3 (12.1%), concentrated in flat Minor
//     pairs (11 Minor-DOWN; AUDCAD alone 3). v4 requires a live market:
//     volatility >= 0.8bp/bar (v3: 0.2, shadow: 0.5), at least 4 of the
//     last 5 closes actually moved, and the last close moved.
//   - Shadow-strong's Major/Minor-only rule removed exotics that performed
//     identically and concentrated it in one regime (33/36 Minor-DOWN,
//     40.0%). v4 allows all categories but only with a fresh feed
//     (<=10s) plus the quality gates above, so breadth returns without
//     stale/flat exotic noise.
//   - Extension capped at 25bp (shadow allowed 40bp): fading a news spike
//     is a different bet than fading an extended trend.
// Direction stays the v3 fade; v3 and shadow-strong logic/counts are
// untouched. Paper/demo only, NOT APPROVED. Breakeven at an 80% payout is
// 55.6% decided wins; neither v3 nor shadow is there, and v4 claims no edge.
export const SHADOW_V4_STRATEGY_VERSION = "shadow-v4-quality-2026-12-24";
export const SHADOW_V4_FILTERS = {
  horizonMin: 5,
  categories: ["Major", "Minor", "Exotic"] as const,
  maxFeedAgeSec: 10,
  rsiTrendUp: [52, 68] as const,
  rsiTrendDown: [32, 48] as const,
  sma20DistanceBps: [1.5, 25] as const,
  momentum5BpsMin: 1.0,
  momentumMovesMin: 3,
  volatilityBpsMin: 0.8,
  emaSeparationBpsMin: 0.5,
  nonFlatMovesMin: 4,
};

function shadowV4Decision(input: ShadowInput): ShadowDecision {
  const failed: string[] = [];
  if (input.horizon !== SHADOW_V4_FILTERS.horizonMin) failed.push(`horizon ${input.horizon}m is not 5m`);
  if (!(SHADOW_V4_FILTERS.categories as readonly string[]).includes(input.category))
    failed.push(`${input.category} pair not in catalog categories`);
  if (input.feedAgeSec === null || input.feedAgeSec > SHADOW_V4_FILTERS.maxFeedAgeSec)
    failed.push(`feed age ${input.feedAgeSec === null ? "unknown" : input.feedAgeSec.toFixed(1) + "s"} > 10s`);
  if (input.v3Signal === "WAIT") failed.push("no v3 confluence signal to quality-gate");
  if (input.score === null || Math.abs(input.score) !== 3) failed.push("score is not +-3");
  const closes = input.closes.filter((c) => Number.isFinite(c) && c > 0).slice(-200);
  if (closes.length < 55) failed.push(`insufficient completed closes (${closes.length} < 55)`);
  if (failed.length || input.v3Signal === "WAIT") return { qualifies: false, trendSignal: null, failed, metrics: null };

  const trendSignal = input.v3Signal === "UP" ? "DOWN" as const : "UP" as const;
  const dir = trendSignal === "UP" ? 1 : -1;
  const price = closes[closes.length - 1] ?? 0;
  const bps = (diff: number) => (diff / price) * 10_000;
  const sma20 = sma(closes, 20);
  const ema12 = last(emaSeries(closes, 12)), ema26 = last(emaSeries(closes, 26));
  const rsi = rsi14(closes);
  const distBps = dir * bps(price - sma20);
  const mom5Bps = dir * bps(price - (closes[closes.length - 6] ?? price));
  const lastMoves = closes.slice(-6).slice(1).map((c, i) => c - (closes[closes.length - 6 + i] ?? c));
  const movesWithTrend = lastMoves.filter((m) => dir * m > 0).length;
  const nonFlatMoves = lastMoves.filter((m) => m !== 0).length;
  const lastMove = lastMoves[lastMoves.length - 1] ?? 0;
  const rets = closes.slice(-21).slice(1).map((c, i) => Math.abs(Math.log(c / (closes[closes.length - 21 + i] ?? c))) * 10000);
  const avgMoveBps = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const emaSepBps = dir * bps(ema12 - ema26);
  const [rsiLo, rsiHi] = trendSignal === "UP" ? SHADOW_V4_FILTERS.rsiTrendUp : SHADOW_V4_FILTERS.rsiTrendDown;
  if (rsi < rsiLo || rsi > rsiHi) failed.push(`RSI ${rsi.toFixed(1)} outside quality zone ${rsiLo}-${rsiHi}`);
  if (distBps < SHADOW_V4_FILTERS.sma20DistanceBps[0] || distBps > SHADOW_V4_FILTERS.sma20DistanceBps[1])
    failed.push(`SMA20 extension ${distBps.toFixed(2)}bp outside 1.5-25bp`);
  if (mom5Bps < SHADOW_V4_FILTERS.momentum5BpsMin) failed.push(`5-bar momentum ${mom5Bps.toFixed(2)}bp < 1.0bp`);
  if (movesWithTrend < SHADOW_V4_FILTERS.momentumMovesMin) failed.push(`only ${movesWithTrend}/5 moves with trend`);
  if (avgMoveBps < SHADOW_V4_FILTERS.volatilityBpsMin) failed.push(`volatility ${avgMoveBps.toFixed(2)}bp/bar < 0.8bp/bar (flat/draw-prone)`);
  if (nonFlatMoves < SHADOW_V4_FILTERS.nonFlatMovesMin || lastMove === 0)
    failed.push(`flat market: ${nonFlatMoves}/5 closes moved, last move ${lastMove === 0 ? "zero" : "nonzero"} (draw-prone)`);
  if (emaSepBps < SHADOW_V4_FILTERS.emaSeparationBpsMin) failed.push(`EMA separation ${emaSepBps.toFixed(2)}bp < 0.5bp`);
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    qualifies: failed.length === 0,
    trendSignal,
    failed,
    metrics: {
      rsi14: round2(rsi), sma20DistanceBps: round2(distBps), momentum5Bps: round2(mom5Bps),
      movesWithTrend, nonFlatMoves, avgMoveBps: round2(avgMoveBps), emaSeparationBps: round2(emaSepBps),
      feedAgeSec: round2(input.feedAgeSec ?? -1),
    },
  };
}


// ---------- SHADOW v5 calm-selection tracker (preregistered, paper only) ----------
// PREREGISTRATION: 2026-12-24T16:04:00Z (20:04 Dubai), recorded here and in
// DATA-ANALYSIS.md / DATA-PLAN.md BEFORE any v5 counting: the table did not
// exist and no v5 row could be recorded before this timestamp. The recorder
// refuses signal timestamps earlier than the preregistration instant, and
// every v5 row stores preregistered_at. Counting is prospective only, from
// deployment of this edit; no existing v3/shadow/v4 row is relabeled, moved
// or counted toward v5, and those three frozen trackers are untouched.
//
// Segment analysis behind this design (DATA-ANALYSIS.md, snapshot 16:40
// Dubai 2026-12-24; parent updates since: shadow-strong ~87 settled at
// ~46% decided, v4 ~38 independent non-draw at ~35%): no category,
// direction, score, hour or session segment was defensibly different (CIs
// overlap; one afternoon regime; dependence inflates nominal n). v5 is
// therefore NOT tuned on that cohort: no threshold below was fit to winning
// rows. It tests a mechanism found by code audit instead — adverse
// selection in candidate ordering. The frozen v4 recorder sorts qualifying
// candidates by avgMoveBps DESCENDING, so when several pairs share a
// currency the MOST volatile pair wins the cooldown slot; shadow-strong
// likewise sorts by momentum descending. Fading the most extended/volatile
// move is exactly the bet most exposed to continuation and spike noise.
//
// HYPOTHESIS (unproven): selecting the CALMEST qualifying Major/Minor pair
// first (lower/moderate avgMoveBps band, fresh feed, anti-draw gate,
// currency cooldown) yields a higher decided win rate and lower draw rate
// than volatile-first selection of the same v3 fade event. Direction stays
// the v3 fade; only selection changes, so the comparison isolates selection.
// Rules frozen at preregistration (any change = new version):
//   - Major/Minor only, 5m only, feed age <= 10s, score +-3 v3 event.
//   - avgMoveBps band 0.6-2.5 bp/bar: live enough to avoid exact-price
//     draws, capped so spike/volatility regimes are excluded outright.
//   - Candidate order: avgMoveBps ASCENDING (calmest first), then fresher
//     feed, then pair name. NEVER descending volatility.
//   - Anti-draw: >=4 of last 5 closes moved and the last close moved.
//   - SMA20 extension 1.5-20bp, 5-bar momentum 0.8-8bp with >=3/5 moves
//     aligned, RSI trend-up 52-65 / trend-down 35-48, EMA sep >=0.5bp.
//   - 15-minute per-currency cooldown, either direction (independence).
//   - Session (Dubai) recorded on every row for later segment reporting;
//     session is recorded, not used as a gate (no session edge is claimed).
// Judgement: only after >=100 independent non-draw (decided) v5 outcomes,
// reported with Wilson 95% CI and payout-adjusted expectancy at an assumed
// 80% payout (breakeven 55.6% decided). Paper/demo only, NOT APPROVED, no
// real-money trading, no auto-execution, no edge claimed before that.
export const SHADOW_V5_STRATEGY_VERSION = "shadow-v5-calm-2026-12-24";
export const SHADOW_V5_PREREGISTERED_AT = Date.parse("2026-12-24T16:04:00Z");
export const SHADOW_V5_TARGET_DECIDED = 100;
export const SHADOW_V5_HYPOTHESIS =
  "Calm-first selection (lower/moderate avgMoveBps band, fresh feed, Major/Minor, anti-draw gate, 15m currency cooldown) of the same v3 fade event beats volatile-first selection; unproven, judged after >=100 independent non-draw outcomes with Wilson CI and 80%-payout expectancy. Paper/demo only, NOT APPROVED.";
export const SHADOW_V5_FILTERS = {
  horizonMin: 5,
  categories: ["Major", "Minor"] as const,
  maxFeedAgeSec: 10,
  rsiTrendUp: [52, 65] as const,
  rsiTrendDown: [35, 48] as const,
  sma20DistanceBps: [1.5, 20] as const,
  momentum5Bps: [0.8, 8] as const,
  momentumMovesMin: 3,
  avgMoveBps: [0.6, 2.5] as const,
  emaSeparationBpsMin: 0.5,
  nonFlatMovesMin: 4,
  cooldownMin: 15,
  candidateOrder: "avgMoveBps ascending (calmest first), then fresher feed, then pair name",
};

// Session label from a signal timestamp, Dubai time (UTC+4, no DST). Same
// boundaries as the Admin segment tables. Recorded per v5 row; not a gate.
export function sessionLabelDubai(ts: number): string {
  const h = new Date(ts + 4 * 3600_000).getUTCHours();
  return h >= 4 && h < 12 ? "Asia (04-12 Dubai)" : h >= 12 && h < 17 ? "Europe (12-17 Dubai)"
    : h >= 17 ? "US overlap (17-24 Dubai)" : "Late (00-04 Dubai)";
}

// Counting opens only at/after preregistration; earlier scans never count.
export function isShadowV5CountingOpen(fetchedAt: number): boolean {
  return fetchedAt >= SHADOW_V5_PREREGISTERED_AT;
}

function shadowV5Decision(input: ShadowInput): ShadowDecision {
  const failed: string[] = [];
  if (input.horizon !== SHADOW_V5_FILTERS.horizonMin) failed.push(`horizon ${input.horizon}m is not 5m`);
  if (!(SHADOW_V5_FILTERS.categories as readonly string[]).includes(input.category))
    failed.push(`${input.category} pair excluded (Major/Minor only)`);
  if (input.feedAgeSec === null || input.feedAgeSec > SHADOW_V5_FILTERS.maxFeedAgeSec)
    failed.push(`feed age ${input.feedAgeSec === null ? "unknown" : input.feedAgeSec.toFixed(1) + "s"} > 10s`);
  if (input.v3Signal === "WAIT") failed.push("no v3 confluence signal to calm-select");
  if (input.score === null || Math.abs(input.score) !== 3) failed.push("score is not +-3");
  const closes = input.closes.filter((c) => Number.isFinite(c) && c > 0).slice(-200);
  if (closes.length < 55) failed.push(`insufficient completed closes (${closes.length} < 55)`);
  if (failed.length || input.v3Signal === "WAIT") return { qualifies: false, trendSignal: null, failed, metrics: null };

  const trendSignal = input.v3Signal === "UP" ? "DOWN" as const : "UP" as const;
  const dir = trendSignal === "UP" ? 1 : -1;
  const price = closes[closes.length - 1] ?? 0;
  const bps = (diff: number) => (diff / price) * 10_000;
  const sma20 = sma(closes, 20);
  const ema12 = last(emaSeries(closes, 12)), ema26 = last(emaSeries(closes, 26));
  const rsi = rsi14(closes);
  const distBps = dir * bps(price - sma20);
  const mom5Bps = dir * bps(price - (closes[closes.length - 6] ?? price));
  const lastMoves = closes.slice(-6).slice(1).map((c, i) => c - (closes[closes.length - 6 + i] ?? c));
  const movesWithTrend = lastMoves.filter((m) => dir * m > 0).length;
  const nonFlatMoves = lastMoves.filter((m) => m !== 0).length;
  const lastMove = lastMoves[lastMoves.length - 1] ?? 0;
  const rets = closes.slice(-21).slice(1).map((c, i) => Math.abs(Math.log(c / (closes[closes.length - 21 + i] ?? c))) * 10000);
  const avgMoveBps = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const emaSepBps = dir * bps(ema12 - ema26);
  const [rsiLo, rsiHi] = trendSignal === "UP" ? SHADOW_V5_FILTERS.rsiTrendUp : SHADOW_V5_FILTERS.rsiTrendDown;
  if (rsi < rsiLo || rsi > rsiHi) failed.push(`RSI ${rsi.toFixed(1)} outside calm zone ${rsiLo}-${rsiHi}`);
  if (distBps < SHADOW_V5_FILTERS.sma20DistanceBps[0] || distBps > SHADOW_V5_FILTERS.sma20DistanceBps[1])
    failed.push(`SMA20 extension ${distBps.toFixed(2)}bp outside 1.5-20bp`);
  if (mom5Bps < SHADOW_V5_FILTERS.momentum5Bps[0] || mom5Bps > SHADOW_V5_FILTERS.momentum5Bps[1])
    failed.push(`5-bar momentum ${mom5Bps.toFixed(2)}bp outside 0.8-8bp`);
  if (movesWithTrend < SHADOW_V5_FILTERS.momentumMovesMin) failed.push(`only ${movesWithTrend}/5 moves with trend`);
  if (avgMoveBps < SHADOW_V5_FILTERS.avgMoveBps[0] || avgMoveBps > SHADOW_V5_FILTERS.avgMoveBps[1])
    failed.push(`avgMove ${avgMoveBps.toFixed(2)}bp/bar outside calm band 0.6-2.5bp/bar`);
  if (nonFlatMoves < SHADOW_V5_FILTERS.nonFlatMovesMin || lastMove === 0)
    failed.push(`flat market: ${nonFlatMoves}/5 closes moved, last move ${lastMove === 0 ? "zero" : "nonzero"} (draw-prone)`);
  if (emaSepBps < SHADOW_V5_FILTERS.emaSeparationBpsMin) failed.push(`EMA separation ${emaSepBps.toFixed(2)}bp < 0.5bp`);
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    qualifies: failed.length === 0,
    trendSignal,
    failed,
    metrics: {
      rsi14: round2(rsi), sma20DistanceBps: round2(distBps), momentum5Bps: round2(mom5Bps),
      movesWithTrend, nonFlatMoves, avgMoveBps: round2(avgMoveBps), emaSeparationBps: round2(emaSepBps),
      feedAgeSec: round2(input.feedAgeSec ?? -1),
    },
  };
}

// Candidate selection for v5: CALMEST qualifying pair first. This is the
// core anti-adverse-selection rule and is regression-tested: candidates are
// sorted by avgMoveBps ASCENDING (never descending), ties break toward the
// fresher feed then pair name for determinism, and the greedy pass then
// enforces the per-currency cooldown exposures. The most volatile pair can
// therefore never win a shared-currency slot over a calmer qualifier.
export function selectShadowV5Candidates<T extends { pair: string; avgMoveBps: number; feedTs: number | null }>(
  candidates: T[], usedExposures: ReadonlySet<string>,
): T[] {
  const ordered = [...candidates].sort((a, b) =>
    a.avgMoveBps - b.avgMoveBps
    || (b.feedTs ?? 0) - (a.feedTs ?? 0)
    || a.pair.localeCompare(b.pair));
  const used = new Set(usedExposures);
  const selected: T[] = [];
  for (const c of ordered) {
    const ex = [c.pair.slice(0, 3), c.pair.slice(3)];
    if (ex.some((e) => used.has(e))) continue;
    ex.forEach((e) => used.add(e));
    selected.push(c);
  }
  return selected;
}


// ---------- SHADOW v6 turn-confirmation tracker (preregistered, paper only) ----------
// PREREGISTRATION: 2026-12-24T18:10:00Z (22:10 Dubai), recorded here and in
// DATA-ANALYSIS.md / DATA-PLAN.md BEFORE any v6 counting: the table did not
// exist and no v6 row could be recorded before this timestamp. The recorder
// refuses signal timestamps earlier than the preregistration instant, and
// every v6 row stores preregistered_at. Counting is prospective only, from
// deployment of this edit; no existing row is relabeled, moved or counted
// toward v6, and v3/shadow-strong/v4/v5 remain frozen and untouched.
//
// Full-cohort analysis behind this design (DATA-ANALYSIS.md, snapshot
// 2026-12-24T17:56Z): pre-v3 33.8% decided (219), v3 51.0% (392, CI
// 46.1-55.9, EV@80% -0.072), shadow-strong 50.0% (94, CI 40.1-59.9,
// EV -0.085; the first 100 settled were 43W/43L/14D), v4 46.3% (95),
// v5 42.9% on only 7 decided. Breakeven at 80% payout is 55.6%; NO cohort
// shows an edge. No direction/category/session/feed-age segment was
// defensibly different after multiple-testing and dependence caveats
// (the eye-catching ones - v3 feed 15-30s 60.6%, shadow UP 63.9% with a
// 25% draw rate, v4 Exotic 52.8% vs Minor 26.1% - are confounded,
// draw-inflated or small-n; none is chased here). Draws stayed 10-15% in
// every cohort, so the anti-draw gate is retained as a quality rule.
//
// HYPOTHESIS (unproven, mechanism-based, not segment-tuned): every frozen
// tracker fades the trend extension WHILE the last completed candle is
// still moving with the trend - i.e. it bets on reversion before any
// reversion has started, fully exposed to continuation. v6 requires TURN
// CONFIRMATION: the extension event must still be intact (price extended
// from SMA20, 5-bar momentum still with the trend) AND the most recent
// completed candle must already have moved AGAINST the trend by a
// non-trivial amount, so the fade enters after the turn begins rather
// than catching a still-accelerating move. The turn is capped so v6 does
// not chase a reversion that has already mostly happened. Direction stays
// the v3 fade; only entry timing/selection changes.
// Rules frozen at preregistration (any change = new version):
//   - All categories (no category cherry-pick), 5m only, feed age <= 10s,
//     score +-3 v3 event.
//   - Turn confirmation: last completed close-to-close move against the
//     trend of 0.2-6bp, while 5-bar momentum remains 0.8-10bp WITH the
//     trend and SMA20 extension remains 1.5-25bp in the trend direction.
//   - avgMoveBps band 0.6-4bp/bar (live, not spiking), anti-draw >=4/5
//     closes moved and last close moved, RSI trend-up 52-68 / trend-down
//     32-48, EMA separation >=0.5bp.
//   - Candidate order: freshest feed first, then pair name (neutral -
//     never ranked by volatility or momentum, avoiding the adverse
//     selection v5 was built to test).
//   - 15-minute per-currency cooldown, either direction (independence).
//   - Session (Dubai) recorded on every row; recorded, not gated.
// Judgement: only after >=100 independent non-draw (decided) v6 outcomes,
// reported with Wilson 95% CI and payout-adjusted expectancy at an assumed
// 80% payout (breakeven 55.6% decided). Paper/demo only, NOT APPROVED, no
// real-money trading, no auto-execution, no edge claimed before that.
export const SHADOW_V6_STRATEGY_VERSION = "shadow-v6-turn-2026-12-24";
export const SHADOW_V6_PREREGISTERED_AT = Date.parse("2026-12-24T18:10:00Z");
export const SHADOW_V6_TARGET_DECIDED = 100;
export const SHADOW_V6_HYPOTHESIS =
  "Turn-confirmed fade: same v3 extension event, but entry only after the most recent completed candle has already moved against the trend (0.2-6bp) while extension/momentum remain intact, beats fading a still-accelerating trend; unproven, judged after >=100 independent non-draw outcomes with Wilson CI and 80%-payout expectancy. Paper/demo only, NOT APPROVED.";
export const SHADOW_V6_FILTERS = {
  horizonMin: 5,
  categories: ["Major", "Minor", "Exotic"] as const,
  maxFeedAgeSec: 10,
  rsiTrendUp: [52, 68] as const,
  rsiTrendDown: [32, 48] as const,
  sma20DistanceBps: [1.5, 25] as const,
  momentum5Bps: [0.8, 10] as const,
  momentumMovesMin: 3,
  avgMoveBps: [0.6, 4] as const,
  emaSeparationBpsMin: 0.5,
  nonFlatMovesMin: 4,
  turnBps: [0.2, 6] as const,
  cooldownMin: 15,
  candidateOrder: "freshest feed first, then pair name (never volatility/momentum ranked)",
};

export function isShadowV6CountingOpen(fetchedAt: number): boolean {
  return fetchedAt >= SHADOW_V6_PREREGISTERED_AT;
}

function shadowV6Decision(input: ShadowInput): ShadowDecision {
  const failed: string[] = [];
  if (input.horizon !== SHADOW_V6_FILTERS.horizonMin) failed.push(`horizon ${input.horizon}m is not 5m`);
  if (!(SHADOW_V6_FILTERS.categories as readonly string[]).includes(input.category))
    failed.push(`${input.category} pair not in catalog categories`);
  if (input.feedAgeSec === null || input.feedAgeSec > SHADOW_V6_FILTERS.maxFeedAgeSec)
    failed.push(`feed age ${input.feedAgeSec === null ? "unknown" : input.feedAgeSec.toFixed(1) + "s"} > 10s`);
  if (input.v3Signal === "WAIT") failed.push("no v3 confluence signal to turn-confirm");
  if (input.score === null || Math.abs(input.score) !== 3) failed.push("score is not +-3");
  const closes = input.closes.filter((c) => Number.isFinite(c) && c > 0).slice(-200);
  if (closes.length < 55) failed.push(`insufficient completed closes (${closes.length} < 55)`);
  if (failed.length || input.v3Signal === "WAIT") return { qualifies: false, trendSignal: null, failed, metrics: null };

  const trendSignal = input.v3Signal === "UP" ? "DOWN" as const : "UP" as const;
  const dir = trendSignal === "UP" ? 1 : -1;
  const price = closes[closes.length - 1] ?? 0;
  const bps = (diff: number) => (diff / price) * 10_000;
  const sma20 = sma(closes, 20);
  const ema12 = last(emaSeries(closes, 12)), ema26 = last(emaSeries(closes, 26));
  const rsi = rsi14(closes);
  const distBps = dir * bps(price - sma20);
  const mom5Bps = dir * bps(price - (closes[closes.length - 6] ?? price));
  const lastMoves = closes.slice(-6).slice(1).map((c, i) => c - (closes[closes.length - 6 + i] ?? c));
  const movesWithTrend = lastMoves.filter((m) => dir * m > 0).length;
  const nonFlatMoves = lastMoves.filter((m) => m !== 0).length;
  const lastMove = lastMoves[lastMoves.length - 1] ?? 0;
  // Turn confirmation: magnitude of the last completed move AGAINST the
  // trend. Negative (or zero) means price is still moving with the trend -
  // the frozen trackers fade that; v6 waits for the turn.
  const turnBps = -dir * bps(lastMove);
  const rets = closes.slice(-21).slice(1).map((c, i) => Math.abs(Math.log(c / (closes[closes.length - 21 + i] ?? c))) * 10000);
  const avgMoveBps = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const emaSepBps = dir * bps(ema12 - ema26);
  const [rsiLo, rsiHi] = trendSignal === "UP" ? SHADOW_V6_FILTERS.rsiTrendUp : SHADOW_V6_FILTERS.rsiTrendDown;
  if (rsi < rsiLo || rsi > rsiHi) failed.push(`RSI ${rsi.toFixed(1)} outside turn zone ${rsiLo}-${rsiHi}`);
  if (distBps < SHADOW_V6_FILTERS.sma20DistanceBps[0] || distBps > SHADOW_V6_FILTERS.sma20DistanceBps[1])
    failed.push(`SMA20 extension ${distBps.toFixed(2)}bp outside 1.5-25bp (extension no longer intact)`);
  if (mom5Bps < SHADOW_V6_FILTERS.momentum5Bps[0] || mom5Bps > SHADOW_V6_FILTERS.momentum5Bps[1])
    failed.push(`5-bar momentum ${mom5Bps.toFixed(2)}bp outside 0.8-10bp`);
  if (movesWithTrend < SHADOW_V6_FILTERS.momentumMovesMin) failed.push(`only ${movesWithTrend}/5 moves with trend`);
  if (turnBps < SHADOW_V6_FILTERS.turnBps[0])
    failed.push(`no turn yet: last completed candle moved ${turnBps.toFixed(2)}bp against trend (< 0.2bp); still accelerating, WAIT`);
  if (turnBps > SHADOW_V6_FILTERS.turnBps[1])
    failed.push(`turn already spent: last candle moved ${turnBps.toFixed(2)}bp against trend (> 6bp)`);
  if (avgMoveBps < SHADOW_V6_FILTERS.avgMoveBps[0] || avgMoveBps > SHADOW_V6_FILTERS.avgMoveBps[1])
    failed.push(`avgMove ${avgMoveBps.toFixed(2)}bp/bar outside band 0.6-4bp/bar`);
  if (nonFlatMoves < SHADOW_V6_FILTERS.nonFlatMovesMin || lastMove === 0)
    failed.push(`flat market: ${nonFlatMoves}/5 closes moved, last move ${lastMove === 0 ? "zero" : "nonzero"} (draw-prone)`);
  if (emaSepBps < SHADOW_V6_FILTERS.emaSeparationBpsMin) failed.push(`EMA separation ${emaSepBps.toFixed(2)}bp < 0.5bp`);
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    qualifies: failed.length === 0,
    trendSignal,
    failed,
    metrics: {
      rsi14: round2(rsi), sma20DistanceBps: round2(distBps), momentum5Bps: round2(mom5Bps),
      movesWithTrend, nonFlatMoves, avgMoveBps: round2(avgMoveBps), emaSeparationBps: round2(emaSepBps),
      turnBps: round2(turnBps), feedAgeSec: round2(input.feedAgeSec ?? -1),
    },
  };
}

// Candidate selection for v6: freshest feed first, then pair name. Neutral
// ordering by design - candidates are NEVER ranked by volatility or
// momentum, so no adverse-selection winner takes a shared-currency slot.
export function selectShadowV6Candidates<T extends { pair: string; feedTs: number | null }>(
  candidates: T[], usedExposures: ReadonlySet<string>,
): T[] {
  const ordered = [...candidates].sort((a, b) =>
    (b.feedTs ?? 0) - (a.feedTs ?? 0) || a.pair.localeCompare(b.pair));
  const used = new Set(usedExposures);
  const selected: T[] = [];
  for (const c of ordered) {
    const ex = [c.pair.slice(0, 3), c.pair.slice(3)];
    if (ex.some((e) => used.has(e))) continue;
    ex.forEach((e) => used.add(e));
    selected.push(c);
  }
  return selected;
}

// ---------- Yahoo fetch (dual-host fresher-wins fallback, 2026-12-25) ----------
// Verified 2026-12-25 08:28 Dubai: no fresher free keyless intraday FX feed
// exists (Frankfurter / fawazahmed0 currency-api are daily-only, live-rates
// keyless allows 3 requests/hour; Yahoo query1 AND query2 both showed
// EURUSD regularMarketTime ~538s old in the thin Christmas market). Best
// available fallback: fetch every spark batch from BOTH Yahoo hosts in
// parallel and keep, per pair, the row with the fresher feedTs (tie: more
// completed closes). If one host fails the other serves the pair; if both
// fail the pair is DATA UNAVAILABLE / WAIT. No price is ever fabricated,
// stale still suppresses to WAIT, and no strategy threshold changes: all
// frozen cohorts (v3/shadow-strong/v4/v5/v6) consume the merged rows
// exactly as before. The winning host is recorded per row (sourceHost,
// persisted in the snapshot explanation) and counted in Admin coverage.
export const FEED_HOSTS = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"] as const;
type SparkRow = { pair: string; price: number | null; feedTs: number | null; closes: number[]; error: string | null; sourceHost: string | null; candleComplete?: boolean; completedCandles?: number; lastCandleTs?: number | null; candleReason?: string; bars?: { ts: number; close: number }[] };

// Fresher-wins merge of the same pair from two hosts. An error row always
// loses to a usable row; between usable rows the fresher feedTs wins, ties
// break toward more completed closes, then toward the first host.
export function mergeSparkRow(a: SparkRow, b: SparkRow): SparkRow {
  if (a.error && !b.error) return b;
  if (b.error && !a.error) return a;
  if (a.error && b.error) return a;
  const aTs = a.feedTs ?? -Infinity, bTs = b.feedTs ?? -Infinity;
  if (bTs > aTs) return b;
  if (aTs > bTs) return a;
  return b.closes.length > a.closes.length ? b : a;
}

// Resolve one chunk from both hosts' results. A failed host contributes no
// rows (the other host serves every pair); if both hosts fail, every pair
// is DATA UNAVAILABLE with both failures named — never a fabricated price.
export function mergeHostResults(
  pairs: string[],
  hostResults: { host: string; rows?: SparkRow[]; error?: string }[],
): SparkRow[] {
  return pairs.map((pair) => {
    let merged: SparkRow | null = null;
    const failures: string[] = [];
    for (const hr of hostResults) {
      const row = hr.rows?.find((r) => r.pair === pair);
      if (row) merged = merged ? mergeSparkRow(merged, row) : row;
      else failures.push(`${hr.host}: ${hr.error ?? "no row returned"}`);
    }
    if (merged && !merged.error) return merged;
    if (merged) {
      return failures.length
        ? { ...merged, error: `DATA UNAVAILABLE: ${merged.error?.replace(/^DATA UNAVAILABLE: /, "") ?? "no usable series"} (other host failed — ${failures.join("; ")})` }
        : merged;
    }
    return { pair, price: null, feedTs: null, closes: [], bars: [], sourceHost: null, candleComplete: false, completedCandles: 0, lastCandleTs: null, candleReason: "no series from either host",
      error: `DATA UNAVAILABLE: both feed hosts failed (${failures.join("; ")}).` };
  });
}

// Indicators run on COMPLETED candles only. Yahoo appends a live tick as the
// final point and the last aligned bar is still forming; including either
// repaints the signal intra-candle (bad candle alignment in the diagnosis).
function completedCloses(closes: number[], stamps: number[], horizon: number, nowMs: number): number[] {
  if (stamps.length !== closes.length) return closes.slice(0, -1);
  const barSec = horizon * 60, nowSec = nowMs / 1000;
  return closes.filter((_, i) => { const ts = stamps[i] ?? 0; return ts % barSec === 0 && ts + barSec <= nowSec; });
}

async function fetchSparkBatch(pairs: string[], horizon: number, host: string): Promise<SparkRow[]> {
  const symbols = pairs.map((p) => `${p}=X`).join(",");
  const url = `https://${host}/v7/finance/spark?symbols=${encodeURIComponent(symbols)}&range=${rangeFor(horizon)}&interval=${horizon}m`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const bySymbol = new Map<string, any>();
  for (const r of data?.spark?.result ?? []) bySymbol.set(String(r.symbol).replace("=X", ""), r);
  return pairs.map((pair) => {
    try {
      const resp = bySymbol.get(pair)?.response?.[0];
      const meta = resp?.meta;
      const rawCloses: unknown[] = resp?.indicators?.quote?.[0]?.close ?? [];
      const stamps: number[] = resp?.timestamp ?? [];
      const paired = rawCloses.map((c, i) => ({ c, ts: stamps[i] ?? 0 })).filter((x) => typeof x.c === "number") as { c: number; ts: number }[];
      const closes = completedCloses(paired.map((x) => x.c), paired.map((x) => x.ts), horizon, Date.now());
      const cc = candleCompleteness(paired.map((x) => x.ts), horizon, Date.now());
      const price = typeof meta?.regularMarketPrice === "number" ? meta.regularMarketPrice : (closes[closes.length - 1] ?? null);
      const feedTs = typeof meta?.regularMarketTime === "number" ? meta.regularMarketTime * 1000 : null;
      const bars = paired.map((x) => ({ ts: x.ts * 1000, close: x.c }));
      if (!price || closes.length === 0) return { pair, price: null, feedTs, closes: [], bars, sourceHost: host, candleComplete: false, completedCandles: cc.completedCount, lastCandleTs: cc.lastCandleTs, candleReason: cc.reason, error: `DATA UNAVAILABLE: ${host} returned no series for this pair.` };
      return { pair, price, feedTs, closes, bars, sourceHost: host, candleComplete: cc.complete, completedCandles: cc.completedCount, lastCandleTs: cc.lastCandleTs, candleReason: cc.reason, error: null };
    } catch {
      return { pair, price: null, feedTs: null, closes: [], bars: [], sourceHost: host, candleComplete: false, completedCandles: 0, lastCandleTs: null, candleReason: "unreadable response", error: `DATA UNAVAILABLE: unreadable feed response from ${host}.` };
    }
  });
}

async function scanAll(horizon: number): Promise<{ rows: SparkRow[]; latencyMs: number }> {
  const started = Date.now();
  const chunks: string[][] = [];
  for (let i = 0; i < CATALOG.length; i += 20) chunks.push(CATALOG.slice(i, i + 20).map((c) => c.pair));
  // Both hosts in parallel per chunk; fresher row wins per pair.
  const perChunk = await Promise.all(chunks.map(async (chunk) => {
    const settled = await Promise.allSettled(FEED_HOSTS.map((host) => fetchSparkBatch(chunk, horizon, host)));
    return mergeHostResults(chunk, settled.map((s, i) => s.status === "fulfilled"
      ? { host: FEED_HOSTS[i] as string, rows: s.value }
      : { host: FEED_HOSTS[i] as string, error: String(s.reason).slice(0, 120) }));
  }));
  const rows: SparkRow[] = perChunk.flat();
  return { rows, latencyMs: Date.now() - started };
}

// ---------- Shared row shaping / settlement ----------
const pairOut = z.object({
  pair: z.string(), category: z.string(), price: z.number().nullable(),
  signal: z.enum(["UP", "DOWN", "WAIT"]), score: z.number().nullable(),
  confidence: z.number().nullable(), risk: z.string(), explanation: z.string(),
  feedTs: z.number().nullable(), fetchedAt: z.number(), latencyMs: z.number().nullable(),
  error: z.string().nullable(), favorite: z.boolean(), sourceHost: z.string().nullable(),
  marketStatus: z.string(), marketLabel: z.string(), marketReason: z.string(),
  sourceAgeSec: z.number().nullable(), candleComplete: z.boolean().nullable(),
  completedCandles: z.number().nullable(), lastCandleTs: z.number().nullable(),
  indicators: z.object({ sma20: z.number(), sma50: z.number(), ema12: z.number(), ema26: z.number(), rsi14: z.number(), macdHist: z.number(), points: z.number() }).nullable(),
});
const tradeOut = z.object({
  id: z.number(), pair: z.string(), direction: z.enum(["UP", "DOWN"]), amount: z.number(),
  horizon: z.number(), entryPrice: z.number(), exitPrice: z.number().nullable(),
  entryTs: z.number(), expiryTs: z.number(), exitSource: z.string().nullable(), exitDeviationSec: z.number().nullable(), exitFeedTs: z.number().nullable(), status: z.enum(["OPEN", "WIN", "LOSS", "DRAW", "VOID"]),
  pnl: z.number().nullable(), note: z.string().nullable(),
});
const settingsOut = z.object({
  horizon: z.number(), sound: z.boolean(), stake: z.number(), maxDailyLoss: z.number(),
  maxConsecutiveLosses: z.number(), maxTradesPerDay: z.number(),
});

async function loadSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  if (row) return { horizon: row.horizon, sound: row.sound === 1, stake: row.stake,
    maxDailyLoss: row.maxDailyLoss, maxConsecutiveLosses: row.maxConsecutiveLosses, maxTradesPerDay: row.maxTradesPerDay };
  const def = { horizon: 5, sound: false, stake: 10, maxDailyLoss: 50, maxConsecutiveLosses: 3, maxTradesPerDay: 20 };
  await db.insert(schema.settings).values({ id: 1, horizon: def.horizon, sound: 0, stake: def.stake, maxDailyLoss: def.maxDailyLoss, maxConsecutiveLosses: def.maxConsecutiveLosses, maxTradesPerDay: def.maxTradesPerDay, updatedAt: Date.now() });
  return def;
}

// Settlement-label integrity (diagnosis fix): an exit price only labels a
// result if its feed timestamp sits inside [expiry-30s, expiry+window].
// Before this, history rows settled with the first price from any later
// scan (potentially hours late), silently changing the effective horizon.
// Missed window => UNRESOLVED / void note, never a fabricated WIN/LOSS.
// Tightened 2026-12-24: holdout exits arrived +110.6s after eval (effective
// horizon ~6m50s on a 5m signal). Polling is every 30s while open, so an
// honest exit should land within ~90s at 5m; later than that the row is
// UNRESOLVED (visible), never labeled on a stale-horizon price.
const settleWindowMs = (horizon: number) => Math.max(45_000, Math.min(180_000, horizon * 18_000));
function exitInWindow(feedTs: number | null, expiryTs: number, horizon: number): boolean {
  return feedTs !== null && feedTs >= expiryTs - 30_000 && feedTs <= expiryTs + settleWindowMs(horizon);
}

// Pure settlement decision (manager audit 8033183520): settlement is
// idempotent and restart-safe because it depends only on the stored row
// status/timestamps plus a fresh price — no in-memory state. A row that is
// not PENDING is never touched again (no retroactive relabeling), an exit
// feed timestamp outside the window never labels WIN/LOSS, and once the
// window has passed the row becomes UNRESOLVED permanently.
// Exit-quote selection (8065440352/8065471560): the regular quote's
// regularMarketTime for illiquid pairs can stay frozen before the window
// then jump past it (>120s jump at 5m), so minute scans that ran on time
// still missed every in-window timestamp and rows went UNRESOLVED. The
// completed 1m bar closes from the same Yahoo series are real observed
// prices at known bar-end times; a bar ending inside the window settles
// the row even if scans were missed or the regular quote jumped over.
// Nothing is fabricated: candidates must be finite, timestamped inside
// [eval-30s, eval+window], and not in the future (incomplete bar).
export type ExitQuote = { price: number; feedTs: number | null; source: string };
// Exit provenance (manager checkpoint 8071265040): the winning candidate's
// source is persisted as exit_source on every tracker settlement so exports
// can evidence regular-quote vs bar-close exits. A completed-bar close is a
// PROXY for the expiry price (bar-end timestamp, close of that bar) — it is
// NOT an exact-expiry quote and NOT a broker/Quotex quote; the regular
// quote is Yahoo's regularMarketPrice at regularMarketTime, also not a
// broker quote. Host is appended when known. Historical rows settled before
// this field existed keep exit_source null (unknown, never backfilled).
export const EXIT_SOURCE_NOTE =
  "exit_source: regular_quote@<host> = Yahoo regularMarketPrice at exit_feed_ts; " +
  "completed_<N>m_bar_close_proxy@<host> = close of the completed N-minute bar ending at exit_feed_ts " +
  "(Yahoo candle-close proxy, not a broker-exact expiry quote); none = UNRESOLVED/VOID, no exit price " +
  "was used; null = settled before provenance recording existed (unknown, never backfilled). " +
  "exit_deviation_sec = (exit_feed_ts - eval_ts)/1000 persisted at settlement (negative = exit price " +
  "timestamped before eval); null when no exit price was used or on historical rows (never backfilled).";
export function exitDeviationSec(exitFeedTs: number | null, evalTs: number): number | null {
  return exitFeedTs === null ? null : (exitFeedTs - evalTs) / 1000;
}
export function formatExitSource(kind: string, host?: string | null): string {
  const bar = /^bar(\d+)m$/.exec(kind);
  const base = kind === "regular" ? "regular_quote"
    : bar ? `completed_${bar[1]}m_bar_close_proxy`
    : kind;
  return host ? `${base}@${host}` : base;
}
export function pickExitQuote(
  candidates: ExitQuote[], evalTs: number, horizon: number, now: number,
): { price: number; feedTs: number; source: string } | null {
  const usable = candidates.filter((c) =>
    Number.isFinite(c.price) && c.feedTs !== null && c.feedTs <= now
    && exitInWindow(c.feedTs, evalTs, horizon)) as { price: number; feedTs: number; source: string }[];
  usable.sort((a, b) =>
    Math.abs(a.feedTs - evalTs) - Math.abs(b.feedTs - evalTs)
    || (a.source.startsWith("regular") ? 0 : 1) - (b.source.startsWith("regular") ? 0 : 1)
    || b.feedTs - a.feedTs);
  return usable[0] ?? null;
}

export function settleDecision(
  status: string, feedTs: number | null, evalTs: number, horizon: number, now: number,
): "SETTLE" | "UNRESOLVED" | "WAIT" | "SKIP" {
  if (status !== "PENDING") return "SKIP";
  if (evalTs > now) return "WAIT";
  if (exitInWindow(feedTs, evalTs, horizon)) return "SETTLE";
  if (now > evalTs + settleWindowMs(horizon)) return "UNRESOLVED";
  return "WAIT";
}

// Wilson 95% CI for a decided win rate (draws/pending/unresolved excluded
// from the denominator, always shown separately). Pure + unit-tested so
// Admin segment tables are reproducible from raw exports.
export function wilsonStats(wins: number, losses: number) {
  const n = wins + losses;
  if (!n) return { winRate: null, ciLow: null, ciHigh: null };
  const z = 1.96, ph = wins / n, d = 1 + (z * z) / n;
  const c = ph + (z * z) / (2 * n), m = z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n));
  const r1 = (x: number) => Math.round(x * 1000) / 10;
  return { winRate: r1(ph), ciLow: r1((c - m) / d), ciHigh: r1((c + m) / d) };
}

// Expectancy per unit stake at an assumed 80% payout (draw = refund).
// Breakeven decided win rate = 1/1.8 = 55.6%. Paper assumption, not a quote.
export function expectancy80(wins: number, losses: number, draws: number): number | null {
  const settled = wins + losses + draws;
  if (!settled) return null;
  return Math.round(((0.8 * wins - losses) / settled) * 1000) / 1000;
}

async function sha256Hex(content: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function settleWithPrices(ctx: Ctx, prices: Map<string, ExitQuote[]>) {
  const pick = (pair: string, evalTs: number, horizon: number) =>
    pickExitQuote(prices.get(pair) ?? [], evalTs, horizon, Date.now());
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const open = await db.select().from(schema.paperTrades).where(eq(schema.paperTrades.status, "OPEN"));
  for (const t of open) {
    if (t.expiryTs > now) continue;
    const p = pick(t.pair, t.expiryTs, t.horizon);
    if (!p) {
      const missed = now > t.expiryTs + settleWindowMs(t.horizon);
      await db.update(schema.paperTrades).set(missed
        ? { status: "VOID" as const, pnl: 0, exitSource: "none", exitDeviationSec: null, exitFeedTs: null, note: "VOID: settlement window missed (no in-window exit price); not counted as win or loss." }
        : { note: "Settlement pending: waiting for an in-window fresh exit price." }).where(eq(schema.paperTrades.id, t.id));
      continue;
    }
    const won = (t.direction === "UP" && p.price > t.entryPrice) || (t.direction === "DOWN" && p.price < t.entryPrice);
    const status = p.price === t.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    const pnl = status === "DRAW" ? 0 : won ? Math.round(t.amount * 0.8 * 100) / 100 : -t.amount;
    await db.update(schema.paperTrades).set({ exitPrice: p.price, exitSource: p.source, exitFeedTs: p.feedTs, exitDeviationSec: exitDeviationSec(p.feedTs, t.expiryTs), status, pnl, note: `Settled with in-window exit price (${p.source}, virtual payout 80% assumption).` }).where(eq(schema.paperTrades.id, t.id));
  }
  // Signal history evaluation
  const pending = await db.select().from(schema.signalHistory).where(eq(schema.signalHistory.status, "PENDING"));
  for (const h of pending) {
    if (h.evalTs > now) continue;
    const p = pick(h.pair, h.evalTs, h.horizon);
    if (!p) {
      if (now > h.evalTs + settleWindowMs(h.horizon))
        await db.update(schema.signalHistory).set({ status: "UNRESOLVED", settleTs: now, exitSource: "none", exitDeviationSec: null, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.signalHistory.id, h.id));
      continue;
    }
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.signalHistory).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs, exitSource: p.source, exitDeviationSec: exitDeviationSec(p.feedTs, h.evalTs) }).where(eq(schema.signalHistory.id, h.id));
  }
  // Shadow tracker settlement: same in-window exit rule, separate table.
  // This never reads or writes v3 signal_history rows.
  const shadowPending = await db.select().from(schema.shadowSignals).where(eq(schema.shadowSignals.status, "PENDING"));
  for (const h of shadowPending) {
    if (h.evalTs > now) continue;
    const p = pick(h.pair, h.evalTs, h.horizon);
    if (!p) {
      if (now > h.evalTs + settleWindowMs(h.horizon))
        await db.update(schema.shadowSignals).set({ status: "UNRESOLVED", settleTs: now, exitSource: "none", exitDeviationSec: null, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.shadowSignals.id, h.id));
      continue;
    }
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.shadowSignals).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs, exitSource: p.source, exitDeviationSec: exitDeviationSec(p.feedTs, h.evalTs) }).where(eq(schema.shadowSignals.id, h.id));
  }
  // SHADOW v4 settlement: same in-window exit rule, its own table. Never
  // reads or writes v3 signal_history or shadow_signals rows.
  const v4Pending = await db.select().from(schema.shadowV4Signals).where(eq(schema.shadowV4Signals.status, "PENDING"));
  for (const h of v4Pending) {
    const p = pick(h.pair, h.evalTs, h.horizon);
    const decision = settleDecision(h.status, p?.feedTs ?? null, h.evalTs, h.horizon, now);
    if (decision === "UNRESOLVED") {
      await db.update(schema.shadowV4Signals).set({ status: "UNRESOLVED", settleTs: now, exitSource: "none", exitDeviationSec: null, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.shadowV4Signals.id, h.id));
      continue;
    }
    if (decision !== "SETTLE" || !p) continue;
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.shadowV4Signals).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs, exitSource: p.source, exitDeviationSec: exitDeviationSec(p.feedTs, h.evalTs) }).where(eq(schema.shadowV4Signals.id, h.id));
  }
  // SHADOW v5 settlement: same pure settleDecision (idempotent, restart-
  // safe, no retroactive relabel), its own table. Never reads or writes
  // v3, shadow-strong or v4 rows.
  const v5Pending = await db.select().from(schema.shadowV5Signals).where(eq(schema.shadowV5Signals.status, "PENDING"));
  for (const h of v5Pending) {
    const p = pick(h.pair, h.evalTs, h.horizon);
    const decision = settleDecision(h.status, p?.feedTs ?? null, h.evalTs, h.horizon, now);
    if (decision === "UNRESOLVED") {
      await db.update(schema.shadowV5Signals).set({ status: "UNRESOLVED", settleTs: now, exitSource: "none", exitDeviationSec: null, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.shadowV5Signals.id, h.id));
      continue;
    }
    if (decision !== "SETTLE" || !p) continue;
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.shadowV5Signals).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs, exitSource: p.source, exitDeviationSec: exitDeviationSec(p.feedTs, h.evalTs) }).where(eq(schema.shadowV5Signals.id, h.id));
  }
  // SHADOW v6 settlement: same pure settleDecision (idempotent, restart-
  // safe, no retroactive relabel), its own table. Never reads or writes
  // v3, shadow-strong, v4 or v5 rows.
  const v6Pending = await db.select().from(schema.shadowV6Signals).where(eq(schema.shadowV6Signals.status, "PENDING"));
  for (const h of v6Pending) {
    const p = pick(h.pair, h.evalTs, h.horizon);
    const decision = settleDecision(h.status, p?.feedTs ?? null, h.evalTs, h.horizon, now);
    if (decision === "UNRESOLVED") {
      await db.update(schema.shadowV6Signals).set({ status: "UNRESOLVED", settleTs: now, exitSource: "none", exitDeviationSec: null, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.shadowV6Signals.id, h.id));
      continue;
    }
    if (decision !== "SETTLE" || !p) continue;
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.shadowV6Signals).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs, exitSource: p.source, exitDeviationSec: exitDeviationSec(p.feedTs, h.evalTs) }).where(eq(schema.shadowV6Signals.id, h.id));
  }
}

// Correlated-cluster dedupe (owner order 2026-12-24): 188 pairs share 8+
// currencies, so one USD move used to record dozens of near-identical
// signals in one scan (largest batch: 74 at one second), inflating n and
// correlating outcomes. Per candle bucket, each currency-direction exposure
// (e.g. USD-short) may be recorded only once; strongest/freshest wins.
function exposures(pair: string, _signal: string): string[] {
  // Any shared currency blocks, either direction: the 5m holdout recorded
  // EUR-long and EUR-short (and CHF both ways) in one scan, so opposite
  // exposures still correlated through the same currency move.
  return [pair.slice(0, 3), pair.slice(3)];
}

async function recordHistory(ctx: Ctx, horizon: number, rows: { pair: string; price: number | null; signal: string; score: number | null; confidence: number | null; feedTs: number | null }[]) {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const bucketStart = Math.floor(now / (horizon * 60_000)) * horizon * 60_000;
  const recent = await db.select().from(schema.signalHistory)
    .where(and(eq(schema.signalHistory.horizon, horizon), gte(schema.signalHistory.signalTs, bucketStart)));
  const usedPairs = new Set(recent.map((r) => r.pair));
  const usedExposures = new Set(recent.flatMap((r) => exposures(r.pair, r.signal)));
  const candidates = rows
    .filter((r) => (r.signal === "UP" || r.signal === "DOWN") && r.price !== null && !usedPairs.has(r.pair))
    .sort((a, b) => Math.abs(b.score ?? 0) - Math.abs(a.score ?? 0) || (b.feedTs ?? 0) - (a.feedTs ?? 0));
  const fresh: typeof candidates = [];
  for (const r of candidates) {
    const ex = exposures(r.pair, r.signal);
    if (ex.some((e) => usedExposures.has(e))) continue;
    ex.forEach((e) => usedExposures.add(e));
    fresh.push(r);
  }
  for (const r of fresh.slice(0, 200)) {
    await db.insert(schema.signalHistory).values({
      pair: r.pair, horizon, signal: r.signal as "UP" | "DOWN", score: r.score, confidence: r.confidence,
      entryPrice: r.price as number, signalTs: now, evalTs: now + horizon * 60_000, feedTs: r.feedTs,
      feedAgeSec: r.feedTs ? Math.round((now - r.feedTs) / 100) / 10 : null,
      candleTs: bucketStart, status: "PENDING", strategy: STRATEGY_VERSION,
    });
  }
  // Prune history older than 30 days
  await db.delete(schema.signalHistory).where(lt(schema.signalHistory.signalTs, now - 30 * 24 * 3600_000));
}

// Record SHADOW strong signals from the same scan that feeds v3, into the
// separate shadow_signals table only. v3 recording above is untouched and
// shadow rows never enter signal_history, v3 stats, or the v3 export.
// Same independence rule as v3: one shadow signal per currency per 5m candle
// bucket, either direction. Shadow rows are kept indefinitely (low volume,
// audit trail); unlike v3 history they are not pruned at 30 days.
async function recordShadow(
  ctx: Ctx, horizon: number, fetchedAt: number,
  rows: SparkRow[],
  values: { pair: string; price: number | null; signal: "UP" | "DOWN" | "WAIT"; score: number | null; confidence: number | null; feedTs: number | null }[],
) {
  if (horizon !== SHADOW_FILTERS.horizonMin) return;
  const db = ctx.db<typeof schema>();
  const bucketStart = Math.floor(fetchedAt / (horizon * 60_000)) * horizon * 60_000;
  const recent = await db.select().from(schema.shadowSignals)
    .where(and(eq(schema.shadowSignals.horizon, horizon), gte(schema.shadowSignals.signalTs, bucketStart)));
  const usedPairs = new Set(recent.map((r) => r.pair));
  const usedExposures = new Set(recent.flatMap((r) => exposures(r.pair, r.signal)));
  const closesByPair = new Map(rows.map((r) => [r.pair, r.closes]));
  const candidates = values
    .filter((v) => (v.signal === "UP" || v.signal === "DOWN") && v.price !== null && !usedPairs.has(v.pair))
    .map((v) => {
      const feedAgeSec = v.feedTs ? (fetchedAt - v.feedTs) / 1000 : null;
      const decision = shadowDecision({
        pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
        feedAgeSec, v3Signal: v.signal, score: v.score, closes: closesByPair.get(v.pair) ?? [],
      });
      return { v, feedAgeSec, decision };
    })
    .filter((c) => c.decision.qualifies && c.decision.trendSignal !== null)
    .sort((a, b) => (b.decision.metrics?.momentum5Bps ?? 0) - (a.decision.metrics?.momentum5Bps ?? 0)
      || (b.v.feedTs ?? 0) - (a.v.feedTs ?? 0));
  for (const { v, feedAgeSec, decision } of candidates) {
    const ex = exposures(v.pair, v.signal);
    if (ex.some((e) => usedExposures.has(e))) continue;
    ex.forEach((e) => usedExposures.add(e));
    await db.insert(schema.shadowSignals).values({
      pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
      signal: v.signal as "UP" | "DOWN", trendSignal: decision.trendSignal as "UP" | "DOWN",
      score: v.score, confidence: v.confidence, entryPrice: v.price as number,
      signalTs: fetchedAt, evalTs: fetchedAt + horizon * 60_000, feedTs: v.feedTs,
      feedAgeSec: feedAgeSec === null ? null : Math.round(feedAgeSec * 10) / 10,
      candleTs: bucketStart, status: "PENDING",
      note: "SHADOW strong-signal paper test (stricter subset of v3 event). NOT APPROVED; not counted in v3 audit.",
      gates: JSON.stringify(decision.metrics), strategy: SHADOW_STRATEGY_VERSION,
    });
  }
}

// Record SHADOW v4 signals from the same scan, into shadow_v4_signals only.
// v3 and shadow-strong recording are untouched; v4 rows never enter their
// tables, stats, or exports. One v4 signal per currency per 5m candle
// bucket, either direction (same independence rule). Kept indefinitely.
async function recordShadowV4(
  ctx: Ctx, horizon: number, fetchedAt: number,
  rows: SparkRow[],
  values: { pair: string; price: number | null; signal: "UP" | "DOWN" | "WAIT"; score: number | null; confidence: number | null; feedTs: number | null }[],
) {
  if (horizon !== SHADOW_V4_FILTERS.horizonMin) return;
  const db = ctx.db<typeof schema>();
  const bucketStart = Math.floor(fetchedAt / (horizon * 60_000)) * horizon * 60_000;
  // Dependence control (manager audit): v3 recorded 173 signals in 34
  // five-minute buckets with 110 currency-sharing pairs inside overlapping
  // 5m windows, so nominal n overstates independent bets. v4 adds a
  // 10-minute per-currency cooldown: no v4 signal may share a currency
  // with any v4 signal recorded in the previous 10 minutes, either
  // direction. Fewer, more independent signals by design.
  const recent = await db.select().from(schema.shadowV4Signals)
    .where(and(eq(schema.shadowV4Signals.horizon, horizon), gte(schema.shadowV4Signals.signalTs, fetchedAt - 10 * 60_000)));
  const usedPairs = new Set(recent.map((r) => r.pair));
  const usedExposures = new Set(recent.flatMap((r) => exposures(r.pair, r.signal)));
  const closesByPair = new Map(rows.map((r) => [r.pair, r.closes]));
  const candidates = values
    .filter((v) => (v.signal === "UP" || v.signal === "DOWN") && v.price !== null && !usedPairs.has(v.pair))
    .map((v) => {
      const feedAgeSec = v.feedTs ? (fetchedAt - v.feedTs) / 1000 : null;
      const decision = shadowV4Decision({
        pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
        feedAgeSec, v3Signal: v.signal, score: v.score, closes: closesByPair.get(v.pair) ?? [],
      });
      return { v, feedAgeSec, decision };
    })
    .filter((c) => c.decision.qualifies && c.decision.trendSignal !== null)
    .sort((a, b) => (b.decision.metrics?.avgMoveBps ?? 0) - (a.decision.metrics?.avgMoveBps ?? 0)
      || (b.v.feedTs ?? 0) - (a.v.feedTs ?? 0));
  for (const { v, feedAgeSec, decision } of candidates) {
    const ex = exposures(v.pair, v.signal);
    if (ex.some((e) => usedExposures.has(e))) continue;
    ex.forEach((e) => usedExposures.add(e));
    await db.insert(schema.shadowV4Signals).values({
      pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
      signal: v.signal as "UP" | "DOWN", trendSignal: decision.trendSignal as "UP" | "DOWN",
      score: v.score, confidence: v.confidence, entryPrice: v.price as number,
      signalTs: fetchedAt, evalTs: fetchedAt + horizon * 60_000, feedTs: v.feedTs,
      feedAgeSec: feedAgeSec === null ? null : Math.round(feedAgeSec * 10) / 10,
      candleTs: bucketStart, status: "PENDING",
      note: "SHADOW v4 quality-gate paper test (hypothesis unproven). NOT APPROVED; not counted in v3 or shadow-strong audits.",
      gates: JSON.stringify(decision.metrics), strategy: SHADOW_V4_STRATEGY_VERSION,
    });
  }
}


// Record SHADOW v5 signals from the same scan, into shadow_v5_signals only.
// v3, shadow-strong and v4 recording are untouched; v5 rows never enter
// their tables, stats, or exports. Prospective only: scans before the
// preregistration instant record nothing. 15-minute per-currency cooldown
// (either direction) plus calm-first candidate ordering (see
// selectShadowV5Candidates) — the most volatile qualifier never wins a
// shared-currency slot. Kept indefinitely (audit trail).
async function recordShadowV5(
  ctx: Ctx, horizon: number, fetchedAt: number,
  rows: SparkRow[],
  values: { pair: string; price: number | null; signal: "UP" | "DOWN" | "WAIT"; score: number | null; confidence: number | null; feedTs: number | null }[],
) {
  if (horizon !== SHADOW_V5_FILTERS.horizonMin) return;
  if (!isShadowV5CountingOpen(fetchedAt)) return;
  const db = ctx.db<typeof schema>();
  const bucketStart = Math.floor(fetchedAt / (horizon * 60_000)) * horizon * 60_000;
  const recent = await db.select().from(schema.shadowV5Signals)
    .where(and(eq(schema.shadowV5Signals.horizon, horizon),
      gte(schema.shadowV5Signals.signalTs, fetchedAt - SHADOW_V5_FILTERS.cooldownMin * 60_000)));
  const usedPairs = new Set(recent.map((r) => r.pair));
  const usedExposures = new Set(recent.flatMap((r) => exposures(r.pair, r.signal)));
  const closesByPair = new Map(rows.map((r) => [r.pair, r.closes]));
  const candidates = values
    .filter((v) => (v.signal === "UP" || v.signal === "DOWN") && v.price !== null && !usedPairs.has(v.pair))
    .map((v) => {
      const feedAgeSec = v.feedTs ? (fetchedAt - v.feedTs) / 1000 : null;
      const decision = shadowV5Decision({
        pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
        feedAgeSec, v3Signal: v.signal, score: v.score, closes: closesByPair.get(v.pair) ?? [],
      });
      return { pair: v.pair, feedTs: v.feedTs, avgMoveBps: decision.metrics?.avgMoveBps ?? Number.POSITIVE_INFINITY, v, feedAgeSec, decision };
    })
    .filter((c) => c.decision.qualifies && c.decision.trendSignal !== null);
  for (const { v, feedAgeSec, decision } of selectShadowV5Candidates(candidates, usedExposures)) {
    await db.insert(schema.shadowV5Signals).values({
      pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
      signal: v.signal as "UP" | "DOWN", trendSignal: decision.trendSignal as "UP" | "DOWN",
      score: v.score, confidence: v.confidence, entryPrice: v.price as number,
      signalTs: fetchedAt, evalTs: fetchedAt + horizon * 60_000, feedTs: v.feedTs,
      feedAgeSec: feedAgeSec === null ? null : Math.round(feedAgeSec * 10) / 10,
      candleTs: bucketStart, status: "PENDING",
      note: "SHADOW v5 calm-selection paper test (preregistered, hypothesis unproven). NOT APPROVED; not counted in v3, shadow-strong or v4 audits.",
      gates: JSON.stringify(decision.metrics), strategy: SHADOW_V5_STRATEGY_VERSION,
      session: sessionLabelDubai(fetchedAt), preregisteredAt: SHADOW_V5_PREREGISTERED_AT,
    });
  }
}


// Record SHADOW v6 signals from the same scan, into shadow_v6_signals only.
// v3, shadow-strong, v4 and v5 recording are untouched; v6 rows never enter
// their tables, stats, or exports. Prospective only: scans before the
// preregistration instant record nothing. 15-minute per-currency cooldown
// (either direction) plus freshest-feed candidate ordering. Kept
// indefinitely (audit trail).
async function recordShadowV6(
  ctx: Ctx, horizon: number, fetchedAt: number,
  rows: SparkRow[],
  values: { pair: string; price: number | null; signal: "UP" | "DOWN" | "WAIT"; score: number | null; confidence: number | null; feedTs: number | null }[],
) {
  if (horizon !== SHADOW_V6_FILTERS.horizonMin) return;
  if (!isShadowV6CountingOpen(fetchedAt)) return;
  const db = ctx.db<typeof schema>();
  const bucketStart = Math.floor(fetchedAt / (horizon * 60_000)) * horizon * 60_000;
  const recent = await db.select().from(schema.shadowV6Signals)
    .where(and(eq(schema.shadowV6Signals.horizon, horizon),
      gte(schema.shadowV6Signals.signalTs, fetchedAt - SHADOW_V6_FILTERS.cooldownMin * 60_000)));
  const usedPairs = new Set(recent.map((r) => r.pair));
  const usedExposures = new Set(recent.flatMap((r) => exposures(r.pair, r.signal)));
  const closesByPair = new Map(rows.map((r) => [r.pair, r.closes]));
  const candidates = values
    .filter((v) => (v.signal === "UP" || v.signal === "DOWN") && v.price !== null && !usedPairs.has(v.pair))
    .map((v) => {
      const feedAgeSec = v.feedTs ? (fetchedAt - v.feedTs) / 1000 : null;
      const decision = shadowV6Decision({
        pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
        feedAgeSec, v3Signal: v.signal, score: v.score, closes: closesByPair.get(v.pair) ?? [],
      });
      return { pair: v.pair, feedTs: v.feedTs, v, feedAgeSec, decision };
    })
    .filter((c) => c.decision.qualifies && c.decision.trendSignal !== null);
  for (const { v, feedAgeSec, decision } of selectShadowV6Candidates(candidates, usedExposures)) {
    await db.insert(schema.shadowV6Signals).values({
      pair: v.pair, category: CATALOG_MAP.get(v.pair) ?? "Unknown", horizon,
      signal: v.signal as "UP" | "DOWN", trendSignal: decision.trendSignal as "UP" | "DOWN",
      score: v.score, confidence: v.confidence, entryPrice: v.price as number,
      signalTs: fetchedAt, evalTs: fetchedAt + horizon * 60_000, feedTs: v.feedTs,
      feedAgeSec: feedAgeSec === null ? null : Math.round(feedAgeSec * 10) / 10,
      candleTs: bucketStart, status: "PENDING",
      note: "SHADOW v6 turn-confirmation paper test (preregistered, hypothesis unproven). NOT APPROVED; not counted in v3, shadow-strong, v4 or v5 audits.",
      gates: JSON.stringify(decision.metrics), strategy: SHADOW_V6_STRATEGY_VERSION,
      session: sessionLabelDubai(fetchedAt), preregisteredAt: SHADOW_V6_PREREGISTERED_AT,
    });
  }
}

// ---------- Full signal-history export (owner only, ALL rows) ----------
// The Admin list shows the latest 100 rows for readability; the export must
// never reuse that capped list. It reads every signal_history row and emits
// every stored field, including id, eval_ts, feed_ts (the source timestamp,
// also emitted as source_ts), exit_feed_ts, note, feed age, candle timestamp
// and settlement timestamp/price (settle_ts / exit_price, also emitted as
// settlement_ts / settlement_price). Paper/demo only; NOT APPROVED.
type HistoryRow = typeof schema.signalHistory.$inferSelect;
const isoOrNull = (ts: number | null) => (ts === null ? null : new Date(ts).toISOString());

export const HISTORY_EXPORT_COLUMNS = [
  "id", "pair", "horizon_min", "signal", "score", "confidence",
  "entry_price", "exit_price", "settlement_price",
  "signal_ts", "signal_time_iso", "eval_ts", "eval_time_iso",
  "feed_ts", "source_ts", "source_time_iso", "feed_age_sec",
  "candle_ts", "candle_time_iso",
  "settle_ts", "settlement_ts", "settlement_time_iso",
  "exit_feed_ts", "exit_feed_time_iso", "exit_source", "exit_deviation_sec", "status", "note", "strategy",
] as const;

function historyExportRecord(h: HistoryRow): Record<(typeof HISTORY_EXPORT_COLUMNS)[number], string | number | null> {
  return {
    id: h.id, pair: h.pair, horizon_min: h.horizon, signal: h.signal,
    score: h.score, confidence: h.confidence,
    entry_price: h.entryPrice, exit_price: h.exitPrice, settlement_price: h.exitPrice,
    signal_ts: h.signalTs, signal_time_iso: isoOrNull(h.signalTs),
    eval_ts: h.evalTs, eval_time_iso: isoOrNull(h.evalTs),
    feed_ts: h.feedTs, source_ts: h.feedTs, source_time_iso: isoOrNull(h.feedTs),
    feed_age_sec: h.feedAgeSec,
    candle_ts: h.candleTs, candle_time_iso: isoOrNull(h.candleTs),
    settle_ts: h.settleTs, settlement_ts: h.settleTs, settlement_time_iso: isoOrNull(h.settleTs),
    exit_feed_ts: h.exitFeedTs, exit_feed_time_iso: isoOrNull(h.exitFeedTs),
    exit_source: h.exitSource ?? null, exit_deviation_sec: h.exitDeviationSec ?? null,
    status: h.status, note: h.note, strategy: h.strategy,
  };
}

const csvCell = (v: string | number | null) => {
  if (v === null) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function serializeHistoryCsv(rows: HistoryRow[]): string {
  const lines = [HISTORY_EXPORT_COLUMNS.join(",")];
  for (const h of rows) {
    const r = historyExportRecord(h);
    lines.push(HISTORY_EXPORT_COLUMNS.map((c) => csvCell(r[c])).join(","));
  }
  return lines.join("\n") + "\n";
}

function serializeHistoryJson(rows: HistoryRow[], exportedAt: number): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — paper/demo signal history export; no real-money trading.",
    row_count: rows.length,
    columns: [...HISTORY_EXPORT_COLUMNS],
    signal_history: rows.map(historyExportRecord),
  }, null, 2);
}

// ---------- SHADOW export (owner only, ALL shadow rows, separate file) ----------
// Kept fully separate from the v3 export above: different table, different
// filename, never merged. Paper/demo only; NOT APPROVED.
type ShadowRow = typeof schema.shadowSignals.$inferSelect;
export const SHADOW_EXPORT_COLUMNS = [
  "id", "pair", "category", "horizon_min", "signal", "trend_signal", "score", "confidence",
  "entry_price", "exit_price", "settlement_price",
  "signal_ts", "signal_time_iso", "eval_ts", "eval_time_iso",
  "feed_ts", "source_ts", "source_time_iso", "feed_age_sec",
  "candle_ts", "candle_time_iso",
  "settle_ts", "settlement_ts", "settlement_time_iso",
  "exit_feed_ts", "exit_feed_time_iso", "exit_source", "exit_deviation_sec", "status", "note", "gates", "strategy",
] as const;

function shadowExportRecord(h: ShadowRow): Record<(typeof SHADOW_EXPORT_COLUMNS)[number], string | number | null> {
  return {
    id: h.id, pair: h.pair, category: h.category, horizon_min: h.horizon, signal: h.signal,
    trend_signal: h.trendSignal, score: h.score, confidence: h.confidence,
    entry_price: h.entryPrice, exit_price: h.exitPrice, settlement_price: h.exitPrice,
    signal_ts: h.signalTs, signal_time_iso: isoOrNull(h.signalTs),
    eval_ts: h.evalTs, eval_time_iso: isoOrNull(h.evalTs),
    feed_ts: h.feedTs, source_ts: h.feedTs, source_time_iso: isoOrNull(h.feedTs),
    feed_age_sec: h.feedAgeSec,
    candle_ts: h.candleTs, candle_time_iso: isoOrNull(h.candleTs),
    settle_ts: h.settleTs, settlement_ts: h.settleTs, settlement_time_iso: isoOrNull(h.settleTs),
    exit_feed_ts: h.exitFeedTs, exit_feed_time_iso: isoOrNull(h.exitFeedTs),
    exit_source: h.exitSource ?? null, exit_deviation_sec: h.exitDeviationSec ?? null,
    status: h.status, note: h.note, gates: h.gates, strategy: h.strategy,
  };
}

function serializeShadowCsv(rows: ShadowRow[]): string {
  const lines = [SHADOW_EXPORT_COLUMNS.join(",")];
  for (const h of rows) {
    const r = shadowExportRecord(h);
    lines.push(SHADOW_EXPORT_COLUMNS.map((c) => csvCell(r[c])).join(","));
  }
  return lines.join("\n") + "\n";
}

function serializeShadowJson(rows: ShadowRow[], exportedAt: number): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — SHADOW strong-signal paper tracker export; separate from the frozen v3 audit, never mixed.",
    strategy: SHADOW_STRATEGY_VERSION,
    filters: SHADOW_FILTERS,
    row_count: rows.length,
    columns: [...SHADOW_EXPORT_COLUMNS],
    shadow_signals: rows.map(shadowExportRecord),
  }, null, 2);
}

// ---------- SHADOW v4 export (owner only, ALL v4 rows, separate file) ----------
type ShadowV4Row = typeof schema.shadowV4Signals.$inferSelect;
function shadowV4ExportRecord(h: ShadowV4Row): Record<(typeof SHADOW_EXPORT_COLUMNS)[number], string | number | null> {
  return shadowExportRecord(h);
}
function serializeShadowV4Csv(rows: ShadowV4Row[]): string {
  const lines = [SHADOW_EXPORT_COLUMNS.join(",")];
  for (const h of rows) {
    const r = shadowV4ExportRecord(h);
    lines.push(SHADOW_EXPORT_COLUMNS.map((c) => csvCell(r[c])).join(","));
  }
  return lines.join("\n") + "\n";
}
function serializeShadowV4Json(rows: ShadowV4Row[], exportedAt: number): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — SHADOW v4 quality-gate paper tracker export (hypothesis unproven); separate from the frozen v3 and shadow-strong audits, never mixed.",
    strategy: SHADOW_V4_STRATEGY_VERSION,
    filters: SHADOW_V4_FILTERS,
    row_count: rows.length,
    columns: [...SHADOW_EXPORT_COLUMNS],
    shadow_v4_signals: rows.map(shadowV4ExportRecord),
  }, null, 2);
}


// ---------- SHADOW v5 export (owner only, ALL v5 rows, separate file) ----------
// Includes session and the preregistration timestamp on every row, plus the
// frozen hypothesis/filters/target in JSON, so an exported file is
// self-documenting. Never merged with v3/shadow/v4 exports.
type ShadowV5Row = typeof schema.shadowV5Signals.$inferSelect;
export const SHADOW_V5_EXPORT_COLUMNS = [
  ...SHADOW_EXPORT_COLUMNS, "session", "preregistered_at", "preregistered_at_iso",
] as const;
function shadowV5ExportRecord(h: ShadowV5Row): Record<(typeof SHADOW_V5_EXPORT_COLUMNS)[number], string | number | null> {
  return {
    ...shadowExportRecord(h),
    session: h.session,
    preregistered_at: h.preregisteredAt,
    preregistered_at_iso: isoOrNull(h.preregisteredAt),
  };
}
function serializeShadowV5Csv(rows: ShadowV5Row[]): string {
  const lines = [SHADOW_V5_EXPORT_COLUMNS.join(",")];
  for (const h of rows) {
    const r = shadowV5ExportRecord(h);
    lines.push(SHADOW_V5_EXPORT_COLUMNS.map((c) => csvCell(r[c])).join(","));
  }
  return lines.join("\n") + "\n";
}
function serializeShadowV5Json(rows: ShadowV5Row[], exportedAt: number): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — SHADOW v5 calm-selection paper tracker export (preregistered, hypothesis unproven); separate from the frozen v3, shadow-strong and v4 audits, never mixed.",
    strategy: SHADOW_V5_STRATEGY_VERSION,
    preregistered_at: new Date(SHADOW_V5_PREREGISTERED_AT).toISOString(),
    hypothesis: SHADOW_V5_HYPOTHESIS,
    target_independent_non_draw: SHADOW_V5_TARGET_DECIDED,
    filters: SHADOW_V5_FILTERS,
    row_count: rows.length,
    columns: [...SHADOW_V5_EXPORT_COLUMNS],
    shadow_v5_signals: rows.map(shadowV5ExportRecord),
  }, null, 2);
}


// ---------- SHADOW v6 export (owner only, ALL v6 rows, separate file) ----------
// Includes session and the preregistration timestamp on every row, plus the
// frozen hypothesis/filters/target in JSON. Never merged with other exports.
type ShadowV6Row = typeof schema.shadowV6Signals.$inferSelect;
export const SHADOW_V6_EXPORT_COLUMNS = SHADOW_V5_EXPORT_COLUMNS;
function shadowV6ExportRecord(h: ShadowV6Row): Record<(typeof SHADOW_V6_EXPORT_COLUMNS)[number], string | number | null> {
  return {
    ...shadowExportRecord(h),
    session: h.session,
    preregistered_at: h.preregisteredAt,
    preregistered_at_iso: isoOrNull(h.preregisteredAt),
  };
}
function serializeShadowV6Csv(rows: ShadowV6Row[]): string {
  const lines = [SHADOW_V6_EXPORT_COLUMNS.join(",")];
  for (const h of rows) {
    const r = shadowV6ExportRecord(h);
    lines.push(SHADOW_V6_EXPORT_COLUMNS.map((c) => csvCell(r[c])).join(","));
  }
  return lines.join("\n") + "\n";
}
function serializeShadowV6Json(rows: ShadowV6Row[], exportedAt: number): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — SHADOW v6 turn-confirmation paper tracker export (preregistered, hypothesis unproven); separate from the frozen v3, shadow-strong, v4 and v5 audits, never mixed.",
    strategy: SHADOW_V6_STRATEGY_VERSION,
    preregistered_at: new Date(SHADOW_V6_PREREGISTERED_AT).toISOString(),
    hypothesis: SHADOW_V6_HYPOTHESIS,
    target_independent_non_draw: SHADOW_V6_TARGET_DECIDED,
    filters: SHADOW_V6_FILTERS,
    row_count: rows.length,
    columns: [...SHADOW_V6_EXPORT_COLUMNS],
    shadow_v6_signals: rows.map(shadowV6ExportRecord),
  }, null, 2);
}

const segmentOut = z.object({
  group: z.string(), label: z.string(), n: z.number(), wins: z.number(), losses: z.number(),
  draws: z.number(), pending: z.number(), unresolved: z.number(),
  winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(),
});
const trackerOut = z.object({
  strategy: z.string(),
  stats: z.object({ total: z.number(), wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
  segments: z.array(segmentOut),
  history: z.array(z.object({
    id: z.number(), pair: z.string(), category: z.string(), horizon: z.number(),
    signal: z.enum(["UP", "DOWN"]), trendSignal: z.enum(["UP", "DOWN"]),
    score: z.number().nullable(), confidence: z.number().nullable(), entryPrice: z.number(),
    exitPrice: z.number().nullable(), signalTs: z.number(), evalTs: z.number(),
    feedTs: z.number().nullable(), feedAgeSec: z.number().nullable(),
    candleTs: z.number().nullable(), settleTs: z.number().nullable(), exitFeedTs: z.number().nullable(),
    exitSource: z.string().nullable(), exitDeviationSec: z.number().nullable(),
    status: z.enum(["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"]), note: z.string().nullable(),
    gates: z.string().nullable(), strategy: z.string().nullable(),
    session: z.string().nullable(),
  })),
});
const shadowV5TrackerOut = trackerOut.extend({
  preregisteredAt: z.number(), preregisteredAtIso: z.string(),
  targetDecided: z.number(), hypothesis: z.string(),
});
const shadowV6TrackerOut = shadowV5TrackerOut;


// ---------- Coverage counts + settlement-due + export bundle (manager
// comments 8038841993/8038847442: export blocker, stale feed, settlement
// delays, counts/feed coverage display) ----------
// Coverage buckets are mutually exclusive and reconcile to the catalog
// total: unavailable (error or no feed timestamp) + stale (feed present but
// older than the horizon limit -> WAIT) + fresh = total. UP/DOWN counts use
// the effective signal at render/scan time, so a pair whose feed has gone
// stale since the scan counts as WAIT, never as a live UP/DOWN.

// ---------- Audit: reconciliation, identical windows, leakage/duplicates ----------
// Reviewer order 2026-12-25. Pure functions over stored rows so Admin, the
// JSON bundle and tests all reproduce the same numbers. No cohort is
// relabeled, merged or tuned; V3 remains the frozen reference and the
// 43W/43L/14D shadow result is reported as no edge (breakeven 55.6%).
export type AuditRow = {
  id?: number; pair: string; horizon: number; signal: string; status: string;
  entryPrice: number; exitPrice: number | null; signalTs: number; evalTs: number;
  feedTs: number | null; feedAgeSec?: number | null; candleTs?: number | null;
  settleTs?: number | null; exitFeedTs?: number | null; exitSource?: string | null; exitDeviationSec?: number | null; note?: string | null; strategy?: string | null;
};
export function cohortStats(rows: { status: string }[]) {
  const wins = rows.filter((r)=>r.status==="WIN").length;
  const losses = rows.filter((r)=>r.status==="LOSS").length;
  const draws = rows.filter((r)=>r.status==="DRAW").length;
  return { total: rows.length, wins, losses, draws,
    pending: rows.filter((r)=>r.status==="PENDING").length,
    unresolved: rows.filter((r)=>r.status==="UNRESOLVED").length,
    decided: wins+losses, settled: wins+losses+draws,
    denominator: "decided = WIN+LOSS only; DRAW/PENDING/UNRESOLVED excluded from win-rate denominator and shown separately",
    ...wilsonStats(wins, losses), expectancy80: expectancy80(wins, losses, draws) };
}
export function unresolvedReason(note: string | null | undefined): string {
  const n = (note ?? "").toLowerCase();
  if (!n) return "no reason recorded";
  if (n.includes("settlement window missed")) return "settlement window missed (no in-window exit price)";
  if (n.includes("void")) return "void (see note)";
  return note as string;
}
export function auditTracker(name: string, rows: AuditRow[], now: number) {
  const unresolved = rows.filter((r)=>r.status==="UNRESOLVED");
  const reasons: Record<string, number> = {};
  for (const r of unresolved) reasons[unresolvedReason(r.note)] = (reasons[unresolvedReason(r.note)] ?? 0) + 1;
  // Leakage / label integrity: entry must not use a future feed/candle,
  // eval must equal signal+horizon, settled exit feed must be in-window,
  // settle time must not precede eval, label must match entry->exit move.
  let futureFeed = 0, futureCandle = 0, evalMismatch = 0, exitOutOfWindow = 0,
      settleBeforeEval = 0, labelMismatch = 0, settledMissingExit = 0, staleEntryFeed = 0;
  for (const r of rows) {
    if (r.feedTs !== null && r.feedTs > r.signalTs + 60_000) futureFeed++;
    if (r.candleTs != null && r.candleTs > r.signalTs) futureCandle++;
    if (r.evalTs !== r.signalTs + r.horizon * 60_000) evalMismatch++;
    if ((r.feedAgeSec ?? 0) > staleLimitSec(r.horizon)) staleEntryFeed++;
    if (["WIN","LOSS","DRAW"].includes(r.status)) {
      if (r.exitPrice === null) settledMissingExit++;
      else {
        const expected = r.exitPrice === r.entryPrice ? "DRAW"
          : (r.signal === "UP") === (r.exitPrice > r.entryPrice) ? "WIN" : "LOSS";
        if (expected !== r.status) labelMismatch++;
      }
      if (!exitInWindow(r.exitFeedTs ?? null, r.evalTs, r.horizon)) exitOutOfWindow++;
      if (r.settleTs != null && r.settleTs < r.evalTs) settleBeforeEval++;
    }
  }
  // Duplicates / dependence: same pair in same candle bucket, and pairs
  // sharing a currency in the same bucket (correlated, not independent).
  const bucket = (r: AuditRow) => Math.floor(r.signalTs / (r.horizon*60_000));
  const pairBucket = new Map<string, number>();
  const currencyBucket = new Map<string, number>();
  for (const r of rows) {
    const pk = `${bucket(r)}:${r.horizon}:${r.pair}`;
    pairBucket.set(pk, (pairBucket.get(pk) ?? 0) + 1);
    for (const c of [r.pair.slice(0,3), r.pair.slice(3)]) {
      const ck = `${bucket(r)}:${r.horizon}:${c}`;
      currencyBucket.set(ck, (currencyBucket.get(ck) ?? 0) + 1);
    }
  }
  const dupPairBuckets = [...pairBucket.values()].filter((n)=>n>1);
  const sharedCurrencyBuckets = [...currencyBucket.values()].filter((n)=>n>1);
  const pending = rows.filter((r)=>r.status==="PENDING");
  return {
    tracker: name, counts: cohortStats(rows),
    firstSignalTs: rows.length ? Math.min(...rows.map((r)=>r.signalTs)) : null,
    lastSignalTs: rows.length ? Math.max(...rows.map((r)=>r.signalTs)) : null,
    unresolvedReasons: reasons,
    unresolvedRows: unresolved.map((r)=>({ id: r.id ?? null, pair: r.pair, signal: r.signal,
      signalTs: r.signalTs, evalTs: r.evalTs, reason: unresolvedReason(r.note), note: r.note ?? null })),
    leakage: { futureFeed, futureCandle, evalMismatch, exitOutOfWindow, settleBeforeEval,
      labelMismatch, settledMissingExit, staleEntryFeed,
      verdict: (futureFeed+futureCandle+evalMismatch+exitOutOfWindow+settleBeforeEval+labelMismatch+settledMissingExit) === 0
        ? "no leakage/label defects detected in stored fields" : "DEFECTS DETECTED — see counts; rows are preserved, not relabeled" },
    duplicates: {
      duplicatePairBucketGroups: dupPairBuckets.length,
      duplicatePairRowsBeyondFirst: dupPairBuckets.reduce((a,n)=>a+n-1,0),
      sharedCurrencyBucketGroups: sharedCurrencyBuckets.length,
      note: "Shared-currency rows in one bucket are correlated; nominal n overstates independent bets.",
    },
    exitProvenance: (() => {
      const settledRows = rows.filter((r)=>["WIN","LOSS","DRAW"].includes(r.status));
      const byKind: Record<string, number> = {};
      for (const r of settledRows) {
        const kind = r.exitSource ? r.exitSource.split("@")[0] as string : "unknown_historical";
        byKind[kind] = (byKind[kind] ?? 0) + 1;
      }
      const unresolvedRows = rows.filter((r)=>r.status==="UNRESOLVED");
      return { settled: settledRows.length, byKind,
        settledWithDeviation: settledRows.filter((r)=>r.exitDeviationSec != null).length,
        unresolved: unresolvedRows.length,
        unresolvedExitSourceNone: unresolvedRows.filter((r)=>r.exitSource === "none").length,
        unresolvedHistoricalNull: unresolvedRows.filter((r)=>r.exitSource == null).length,
        note: EXIT_SOURCE_NOTE };
    })(),
    missingOutcomes: {
      pending: pending.length,
      pendingOverdue: pending.filter((r)=>r.evalTs + settleWindowMs(r.horizon) < now).length,
      unresolved: unresolved.length,
      settledMissingExit,
      note: "Overdue PENDING means settlement has not run since expiry (scan gap); UNRESOLVED means the in-window exit was missed. Neither is counted as WIN/LOSS.",
    },
  };
}
// Identical-window comparison: both cohorts restricted to the intersection
// of their signal-time ranges, same denominator rule. This is the only
// like-for-like V3-vs-shadow comparison; full-history rates cover different
// periods and must not be compared directly.
export function identicalWindow(v3Rows: AuditRow[], otherRows: AuditRow[], otherName: string) {
  if (!v3Rows.length || !otherRows.length)
    return { other: otherName, windowStartTs: null, windowEndTs: null,
      v3: cohortStats([]), otherStats: cohortStats([]),
      note: "No overlapping window (a cohort is empty) — no comparison claimed." };
  const start = Math.max(Math.min(...v3Rows.map((r)=>r.signalTs)), Math.min(...otherRows.map((r)=>r.signalTs)));
  const end = Math.min(Math.max(...v3Rows.map((r)=>r.signalTs)), Math.max(...otherRows.map((r)=>r.signalTs)));
  const inWin = (r: AuditRow) => r.signalTs >= start && r.signalTs <= end;
  return { other: otherName, windowStartTs: start, windowEndTs: end,
    windowStartIso: new Date(start).toISOString(), windowEndIso: new Date(end).toISOString(),
    v3: cohortStats(v3Rows.filter(inWin)), otherStats: cohortStats(otherRows.filter(inWin)),
    note: "Identical signal-time window for both cohorts; decided = WIN+LOSS. Overlapping/dependent rows remain — CIs are nominal." };
}
export function reconcileV3(allHistory: AuditRow[]) {
  const v3 = allHistory.filter((r)=>(r.strategy ?? "pre-v3-momentum") === STRATEGY_VERSION);
  const preV3 = allHistory.filter((r)=>(r.strategy ?? "pre-v3-momentum") !== STRATEGY_VERSION);
  return {
    fullHistory: cohortStats(allHistory),
    preV3Momentum: cohortStats(preV3),
    v3Only: cohortStats(v3),
    reviewerReportedReference: {
      v3CohortWinRatePct: 51, fullHistoryWins: 250, fullHistoryLosses: 313,
      note: "Reviewer-reported snapshot values (2026-12-25), not live counts. Live counts above will differ as prospective paper validation continues.",
    },
    explanation: [
      "The ~51% figure is the V3-ONLY cohort (strategy=v3-meanrev-2026-12-24) at snapshot time.",
      "250W/313L is FULL signal_history at snapshot time, which also includes the pre-v3 momentum cohort (systematically losing, ~33.8% decided) recorded before the versioned fade.",
      "Denominator in both: decided = WIN+LOSS only. DRAW, PENDING and UNRESOLVED are excluded from the win rate and reported separately, so total rows > decided.",
      "Full-history decided therefore mixes two opposite-direction strategies over different periods; it is an audit total, not a strategy estimate. Compare V3 only against shadow/V4/V5/V6 on identical windows.",
      "No row was deleted or relabeled to reconcile these numbers; the difference is filter (strategy) + snapshot time + denominator, documented here.",
    ],
  };
}
export function buildAuditReport(input: {
  v3History: AuditRow[]; shadow: AuditRow[]; shadowV4: AuditRow[]; shadowV5: AuditRow[]; shadowV6: AuditRow[];
}, now: number) {
  const v3Only = input.v3History.filter((r)=>(r.strategy ?? "pre-v3-momentum") === STRATEGY_VERSION);
  return {
    generatedAt: new Date(now).toISOString(),
    paperDemoOnly: true, approved: false,
    frozenReference: STRATEGY_VERSION,
    noNewStrategyVersion: "No new strategy version was created in this edit; V3/shadow/V4/V5/V6 rules and cohorts are frozen and preserved.",
    edgeStatement: "No tracker establishes an edge. Shadow first-100 43W/43L/14D = 50.0% decided, below the 55.6% breakeven at an assumed 80% payout.",
    reconciliation: reconcileV3(input.v3History),
    trackers: [
      auditTracker("v3_full_history", input.v3History, now),
      auditTracker("v3_only", v3Only, now),
      auditTracker("shadow_strong", input.shadow, now),
      auditTracker("shadow_v4", input.shadowV4, now),
      auditTracker("shadow_v5", input.shadowV5, now),
      auditTracker("shadow_v6", input.shadowV6, now),
    ],
    identicalWindowComparisons: [
      identicalWindow(v3Only, input.shadow, "shadow_strong"),
      identicalWindow(v3Only, input.shadowV4, "shadow_v4"),
      identicalWindow(v3Only, input.shadowV5, "shadow_v5"),
      identicalWindow(v3Only, input.shadowV6, "shadow_v6"),
    ],
    prospectiveValidation: "Paper-only prospective validation continues after market reopening with frozen rules; no tuning on evaluation data. Judgement only after >=100 independent non-draw outcomes per tracker with Wilson CI + expectancy.",
  };
}
// One-file CSV bundle: unified columns with an explicit tracker column;
// cohorts stay distinguishable on every row and are never pooled.
export const ALL_TRACKERS_CSV_COLUMNS = [
  "tracker","id","pair","category","horizon_min","signal","trend_signal","score","confidence",
  "entry_price","exit_price","signal_ts","signal_time_iso","eval_ts","eval_time_iso",
  "feed_ts","source_time_iso","feed_age_sec","candle_ts","settle_ts","exit_feed_ts","exit_source","exit_deviation_sec",
  "status","strategy","session","preregistered_at_iso","gates","note",
] as const;
export function serializeAllTrackersCsv(sections: { name: string; rows: Record<string, string|number|null>[] }[]): string {
  const lines = [ALL_TRACKERS_CSV_COLUMNS.join(",")];
  for (const sec of sections) for (const r of sec.rows) {
    lines.push(ALL_TRACKERS_CSV_COLUMNS.map((c)=>csvCell(c==="tracker" ? sec.name : (r[c] ?? null))).join(","));
  }
  return lines.join("\n") + "\n";
}

export function coverageCounts(
  pairs: { pair?: string; signal: string; feedTs: number | null; error: string | null; sourceHost?: string | null; candleComplete?: boolean | null; marketStatus?: string }[],
  now: number, horizon: number,
) {
  let fresh = 0, stale = 0, unavailable = 0, up = 0, down = 0, wait = 0;
  let marketOpenFresh = 0, holidayThinFresh = 0, scheduledClosed = 0, holidayThinStale = 0,
      feedFailureSuspect = 0, incompleteCandles = 0, timestampInvalid = 0, marketUnavailable = 0;
  let sourceQuery1 = 0, sourceQuery2 = 0, sourceUnknown = 0;
  for (const p of pairs) {
    if (p.sourceHost === "query1.finance.yahoo.com") sourceQuery1++;
    else if (p.sourceHost === "query2.finance.yahoo.com") sourceQuery2++;
    else sourceUnknown++;
  }
  for (const p of pairs) {
    const ageSec = p.feedTs ? (now - p.feedTs) / 1000 : null;
    if (p.error || ageSec === null) unavailable++;
    else if (ageSec > staleLimitSec(horizon)) stale++;
    else fresh++;
    const m = p.pair ? classifyMarket({ pair: p.pair, feedTs: p.feedTs, error: p.error, candleComplete: p.candleComplete ?? null, now, horizon }) : null;
    const status = p.marketStatus ?? m?.status;
    if (status === "OPEN_FRESH") marketOpenFresh++;
    else if (status === "OPEN_HOLIDAY_THIN_FRESH") holidayThinFresh++;
    else if (status === "SCHEDULED_CLOSED_WEEKEND") scheduledClosed++;
    else if (status === "SCHEDULED_HOLIDAY_THIN_STALE") holidayThinStale++;
    else if (status === "OPEN_STALE_FEED_FAILURE_SUSPECT") feedFailureSuspect++;
    else if (status === "INCOMPLETE_CANDLES") incompleteCandles++;
    else if (status === "TIMESTAMP_INVALID") timestampInvalid++;
    else if (status === "DATA_UNAVAILABLE") marketUnavailable++;
    const tradable = m ? m.tradable : !(p.error || ageSec === null || ageSec > staleLimitSec(horizon));
    const effective = tradable ? p.signal : "WAIT";
    if (effective === "UP") up++; else if (effective === "DOWN") down++; else wait++;
  }
  const ages = pairs.filter((p) => p.feedTs).map((p) => (now - (p.feedTs as number)) / 1000);
  return {
    total: pairs.length, fresh, stale, unavailable, up, down, wait, sourceQuery1, sourceQuery2, sourceUnknown,
    marketOpenFresh, holidayThinFresh, scheduledClosed, holidayThinStale,
    feedFailureSuspect, incompleteCandles, timestampInvalid, marketUnavailable,
    avgFeedAgeSec: ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null,
  };
}

// Settlement-delay guard: if any pending record is due (or due within 15s),
// a cached dashboard response must not delay settlement — the owner scan
// runs fresh so the exit price is captured inside the settlement window.
export function isSettlementDueSoon(evalTsList: number[], now: number): boolean {
  return evalTsList.some((t) => t <= now + 15_000);
}

async function pendingRows(ctx: Ctx): Promise<{ pair: string; evalTs: number }[]> {
  const db = ctx.db<typeof schema>();
  const lists = await Promise.all([
    db.select({ pair: schema.signalHistory.pair, evalTs: schema.signalHistory.evalTs }).from(schema.signalHistory).where(eq(schema.signalHistory.status, "PENDING")),
    db.select({ pair: schema.shadowSignals.pair, evalTs: schema.shadowSignals.evalTs }).from(schema.shadowSignals).where(eq(schema.shadowSignals.status, "PENDING")),
    db.select({ pair: schema.shadowV4Signals.pair, evalTs: schema.shadowV4Signals.evalTs }).from(schema.shadowV4Signals).where(eq(schema.shadowV4Signals.status, "PENDING")),
    db.select({ pair: schema.shadowV5Signals.pair, evalTs: schema.shadowV5Signals.evalTs }).from(schema.shadowV5Signals).where(eq(schema.shadowV5Signals.status, "PENDING")),
    db.select({ pair: schema.shadowV6Signals.pair, evalTs: schema.shadowV6Signals.evalTs }).from(schema.shadowV6Signals).where(eq(schema.shadowV6Signals.status, "PENDING")),
    db.select({ pair: schema.paperTrades.pair, evalTs: schema.paperTrades.expiryTs }).from(schema.paperTrades).where(eq(schema.paperTrades.status, "OPEN")),
  ]);
  return lists.flat();
}

async function pendingEvalTs(ctx: Ctx): Promise<number[]> {
  const db = ctx.db<typeof schema>();
  const lists = await Promise.all([
    db.select({ evalTs: schema.signalHistory.evalTs }).from(schema.signalHistory).where(eq(schema.signalHistory.status, "PENDING")),
    db.select({ evalTs: schema.shadowSignals.evalTs }).from(schema.shadowSignals).where(eq(schema.shadowSignals.status, "PENDING")),
    db.select({ evalTs: schema.shadowV4Signals.evalTs }).from(schema.shadowV4Signals).where(eq(schema.shadowV4Signals.status, "PENDING")),
    db.select({ evalTs: schema.shadowV5Signals.evalTs }).from(schema.shadowV5Signals).where(eq(schema.shadowV5Signals.status, "PENDING")),
    db.select({ evalTs: schema.shadowV6Signals.evalTs }).from(schema.shadowV6Signals).where(eq(schema.shadowV6Signals.status, "PENDING")),
    db.select({ evalTs: schema.paperTrades.expiryTs }).from(schema.paperTrades).where(eq(schema.paperTrades.status, "OPEN")),
  ]);
  return lists.flatMap((l) => l.map((r) => r.evalTs));
}

// One-file export bundle: every tracker in ONE JSON file, each tracker kept
// as its own clearly-labeled section with its own row count (never merged
// into one table), so the owner has exactly one file to share. This is the
// end-to-end fix for the export blocker where separate CSV/JSON files per
// tracker did not reach the workspace.
export function serializeAllTrackersBundle(
  sections: { name: string; strategy: string; rows: unknown[] }[],
  exportedAt: number,
  audit?: unknown,
): string {
  return JSON.stringify({
    exported_at: new Date(exportedAt).toISOString(),
    paper_demo_only: true,
    approved: false,
    exit_source_note: EXIT_SOURCE_NOTE,
    status_note: "NOT APPROVED — one-file bundle of separate paper trackers (v3, shadow-strong, shadow v4, shadow v5, shadow v6). Sections are separate audits, never mixed.",
    total_rows: sections.reduce((n, s) => n + s.rows.length, 0),
    per_cohort_counts: Object.fromEntries(sections.map((s) => [s.name, s.rows.length])),
    ...(audit !== undefined ? { audit } : {}),
    trackers: Object.fromEntries(sections.map((s) => [s.name, {
      strategy: s.strategy, row_count: s.rows.length, rows: s.rows,
    }])),
  }, null, 2);
}

export const Actions = {
  getDashboard: defineAction({
    description: "Returns the All Signals scan for a horizon (cached 45s), favorites, paper trades, settings and feed coverage; stale or missing feeds are suppressed to WAIT.",
    request: z.object({ horizon: horizonSchema, force: z.boolean().default(false) }),
    response: z.object({
      serverNow: z.number(), horizon: z.number(), fetchedAt: z.number().nullable(),
      scanLatencyMs: z.number().nullable(), sourceError: z.string().nullable(),
      catalogSize: z.number(), pairs: z.array(pairOut), settings: settingsOut,
      paper: z.object({ trades: z.array(tradeOut), wins: z.number(), losses: z.number(), draws: z.number(), open: z.number(), pnl: z.number(), stopReason: z.string().nullable() }),
      coverage: z.object({ total: z.number(), fresh: z.number(), stale: z.number(), unavailable: z.number(), up: z.number(), down: z.number(), wait: z.number(), avgFeedAgeSec: z.number().nullable(), sourceQuery1: z.number(), sourceQuery2: z.number(), sourceUnknown: z.number(), marketOpenFresh: z.number(), holidayThinFresh: z.number(), scheduledClosed: z.number(), holidayThinStale: z.number(), feedFailureSuspect: z.number(), incompleteCandles: z.number(), timestampInvalid: z.number(), marketUnavailable: z.number() }),
      // Verified login state for the header Login button/section. Identity
      // comes from the Muse account serving this space (ctx.viewer); there
      // is no password login inside the page and none is ever collected.
      viewer: z.object({ isOwner: z.boolean(), signedIn: z.boolean() }),
      // Currently pending SHADOW strong signals (separate tracker, paper
      // only) so the scanner can badge them. Never part of v3 counts.
      shadowPending: z.array(z.object({
        pair: z.string(), signal: z.enum(["UP", "DOWN"]), signalTs: z.number(), evalTs: z.number(),
      })),
      // Pending SHADOW v4 quality-gate signals (third separate tracker).
      shadowV4Pending: z.array(z.object({
        pair: z.string(), signal: z.enum(["UP", "DOWN"]), signalTs: z.number(), evalTs: z.number(),
      })),
      // Pending SHADOW v5 calm-selection signals (fourth separate tracker,
      // preregistered 2026-12-24T16:04:00Z).
      shadowV5Pending: z.array(z.object({
        pair: z.string(), signal: z.enum(["UP", "DOWN"]), signalTs: z.number(), evalTs: z.number(),
      })),
      // Pending SHADOW v6 turn-confirmation signals (fifth separate
      // tracker, preregistered 2026-12-24T18:10:00Z).
      shadowV6Pending: z.array(z.object({
        pair: z.string(), signal: z.enum(["UP", "DOWN"]), signalTs: z.number(), evalTs: z.number(),
      })),
      // Paper performance summary (aggregate counts only, no owner records),
      // kept separate per tracker so the mobile view shows signals/freshness
      // first and performance second. Paper/demo only, NOT APPROVED.
      performance: z.object({
        v3: z.object({ wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
        shadow: z.object({ wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
        shadowV4: z.object({ wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
        shadowV5: z.object({ wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
        shadowV6: z.object({ wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(), expectancy80: z.number().nullable() }),
      }).nullable(),
    }),
    async handler(ctx, args) {
      // Owner gets settings/favorites/paper trades and scan writes
      // (snapshots, history recording, settlement). Non-owner viewers get a
      // read-only signal view from cache: no owner data, no writes.
      const isOwner = !!ctx.viewer?.isOwner;
      const db = ctx.db<typeof schema>();
      const now = Date.now();
      const existing = await db.select().from(schema.snapshots).where(eq(schema.snapshots.horizon, args.horizon));
      const cacheFresh = existing.length === CATALOG.length && existing.every((r) => now - r.fetchedAt < CACHE_MS);
      let sourceError: string | null = null;
      let scanLatencyMs: number | null = existing[0]?.latencyMs ?? null;

      const settlementDue = isOwner && isSettlementDueSoon(await pendingEvalTs(ctx), now);
      if (isOwner && (!cacheFresh || args.force || settlementDue)) {
        try {
          const { rows, latencyMs } = await scanAll(args.horizon);
          scanLatencyMs = latencyMs;
          const fetchedAt = Date.now();
          const values = rows.map((r) => {
            const d = r.error ? { signal: "WAIT" as const, score: null, confidence: null, risk: "unknown", explanation: r.error, indicators: null } : decide(r.closes);
            const mkt = classifyMarket({ pair: r.pair, feedTs: r.feedTs, error: r.error, candleComplete: r.candleComplete ?? null, now: fetchedAt, horizon: args.horizon });
            return {
              pair: r.pair, horizon: args.horizon, price: r.price,
              signal: mkt.tradable ? d.signal : "WAIT" as const, score: d.score, confidence: d.confidence,
              risk: d.risk, explanation: `${!mkt.tradable && !r.error ? `${mkt.label}: ${mkt.reason} Signal suppressed to WAIT. ${d.explanation}` : d.explanation}${r.sourceHost ? ` [feed source: ${r.sourceHost}]` : ""} [candles: ${r.candleComplete ? "complete" : "incomplete"} ${r.completedCandles ?? 0} last ${r.lastCandleTs ?? "none"}]`,
              indicators: JSON.stringify(d.indicators), feedTs: r.feedTs, fetchedAt, latencyMs, error: r.error,
            };
          });
          await db.delete(schema.snapshots).where(eq(schema.snapshots.horizon, args.horizon));
          for (let i = 0; i < values.length; i += 50) await db.insert(schema.snapshots).values(values.slice(i, i + 50));
          const prices = new Map<string, ExitQuote[]>(rows.map((r) => [r.pair,
            r.price !== null ? [{ price: r.price, feedTs: r.feedTs, source: formatExitSource("regular", r.sourceHost) }] : []]));
          // Settlement bars: for pairs with a pending row due within the
          // window (or overdue), fetch completed 1m bars from both hosts
          // so an in-window bar close can settle even if the regular
          // quote jumped over the window or scans were missed.
          try {
            const duePairs = [...new Set((await pendingRows(ctx))
              .filter((r) => r.evalTs <= Date.now() + settleWindowMs(args.horizon))
              .map((r) => r.pair))].slice(0, 60);
            if (duePairs.length) {
              const settledBars = await Promise.allSettled(FEED_HOSTS.map((host) => fetchSparkBatch(duePairs, 1, host)));
              const barRows = mergeHostResults(duePairs, settledBars.map((x, i) => x.status === "fulfilled"
                ? { host: FEED_HOSTS[i] as string, rows: x.value }
                : { host: FEED_HOSTS[i] as string, error: String(x.reason).slice(0, 120) }));
              for (const br of barRows) {
                const list = prices.get(br.pair) ?? [];
                for (const b of br.bars ?? [])
                  list.push({ price: b.close, feedTs: b.ts + 60_000, source: formatExitSource("bar1m", br.sourceHost) });
                prices.set(br.pair, list);
              }
            }
          } catch { /* bar fetch is best-effort; regular quotes still settle */ }
          await settleWithPrices(ctx, prices);
          await recordHistory(ctx, args.horizon, values);
          await recordShadow(ctx, args.horizon, fetchedAt, rows, values);
          await recordShadowV4(ctx, args.horizon, fetchedAt, rows, values);
          await recordShadowV5(ctx, args.horizon, fetchedAt, rows, values);
          await recordShadowV6(ctx, args.horizon, fetchedAt, rows, values);
          if (rows.every((r) => r.error)) sourceError = "Feed unreachable — showing WAIT for every pair. Auto-retrying.";
        } catch (e) {
          sourceError = `Feed unreachable (${String(e).slice(0, 140)}) — signals suppressed to WAIT until reconnect.`;
        }
      }

      const snaps = await db.select().from(schema.snapshots).where(eq(schema.snapshots.horizon, args.horizon));
      const snapMap = new Map(snaps.map((s) => [s.pair, s]));
      const favs = new Set(isOwner ? (await db.select().from(schema.favorites)).map((f) => f.pair) : []);
      const pairs = CATALOG.map(({ pair, category }) => {
        const s = snapMap.get(pair);
        if (!s) { const m0 = classifyMarket({ pair, feedTs: null, error: "no scan", candleComplete: false, now: Date.now(), horizon: args.horizon });
          return { pair, category, price: null, signal: "WAIT" as const, score: null, confidence: null,
          risk: "unknown", explanation: "Not scanned yet — WAIT.", feedTs: null, fetchedAt: 0, latencyMs: null,
          error: "DATA UNAVAILABLE: no scan result yet.", favorite: favs.has(pair), sourceHost: null, indicators: null,
          marketStatus: m0.status, marketLabel: m0.label, marketReason: m0.reason, sourceAgeSec: null,
          candleComplete: false, completedCandles: 0, lastCandleTs: null }; }
        let indicators = null;
        try { indicators = JSON.parse(s.indicators); } catch { indicators = null; }
        const candleMatch = s.explanation.match(/\[candles: (complete|incomplete) (\d+) last (\d+|none)\]/);
        const candleComplete = candleMatch ? candleMatch[1] === "complete" : null;
        const mkt = classifyMarket({ pair, feedTs: s.feedTs, error: s.error, candleComplete, now: Date.now(), horizon: args.horizon });
        return { pair, category, price: s.price, signal: mkt.tradable ? s.signal : "WAIT" as const, score: s.score, confidence: s.confidence,
          risk: s.risk, explanation: s.explanation, feedTs: s.feedTs, fetchedAt: s.fetchedAt,
          latencyMs: s.latencyMs, error: s.error, favorite: favs.has(pair),
          sourceHost: s.explanation.match(/\[feed source: (query[12]\.finance\.yahoo\.com)\]/)?.[1] ?? null, indicators,
          marketStatus: mkt.status, marketLabel: mkt.label, marketReason: mkt.reason, sourceAgeSec: mkt.sourceAgeSec,
          candleComplete, completedCandles: candleMatch ? Number(candleMatch[2]) : null,
          lastCandleTs: candleMatch && candleMatch[3] !== "none" ? Number(candleMatch[3]) : null };
      });
      const coverage = coverageCounts(pairs, Date.now(), args.horizon);
      const trades = isOwner ? await db.select().from(schema.paperTrades).orderBy(desc(schema.paperTrades.id)).limit(50) : [];
      const settings = isOwner ? await loadSettings(ctx)
        : { horizon: 5, sound: false, stake: 10, maxDailyLoss: 50, maxConsecutiveLosses: 3, maxTradesPerDay: 20 };
      const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
      const today = trades.filter((t) => t.entryTs >= dayStart.getTime());
      const todayPnl = today.reduce((s, t) => s + (t.pnl ?? 0), 0);
      let consec = 0;
      for (const t of trades) { if (t.status === "LOSS") consec++; else if (t.status === "WIN") break; }
      const stopReason = todayPnl <= -Math.abs(settings.maxDailyLoss) ? `Stop rule: daily paper loss limit ${settings.maxDailyLoss} reached.`
        : consec >= settings.maxConsecutiveLosses ? `Stop rule: ${consec} consecutive paper losses.`
        : today.length >= settings.maxTradesPerDay ? `Stop rule: ${settings.maxTradesPerDay} paper trades today.`
        : null;
      return {
        serverNow: Date.now(), horizon: args.horizon,
        fetchedAt: snaps[0]?.fetchedAt ?? null, scanLatencyMs, sourceError,
        catalogSize: CATALOG.length, pairs, settings,
        paper: { trades, wins: trades.filter((t) => t.status === "WIN").length,
          losses: trades.filter((t) => t.status === "LOSS").length,
          draws: trades.filter((t) => t.status === "DRAW").length,
          open: trades.filter((t) => t.status === "OPEN").length,
          pnl: Math.round(trades.reduce((s, t) => s + (t.pnl ?? 0), 0) * 100) / 100, stopReason },
        coverage,
        viewer: { isOwner, signedIn: !!ctx.viewer },
        shadowPending: (await db.select().from(schema.shadowSignals)
          .where(eq(schema.shadowSignals.status, "PENDING")).orderBy(desc(schema.shadowSignals.id)))
          .map((s) => ({ pair: s.pair, signal: s.signal, signalTs: s.signalTs, evalTs: s.evalTs })),
        shadowV4Pending: (await db.select().from(schema.shadowV4Signals)
          .where(eq(schema.shadowV4Signals.status, "PENDING")).orderBy(desc(schema.shadowV4Signals.id)))
          .map((s) => ({ pair: s.pair, signal: s.signal, signalTs: s.signalTs, evalTs: s.evalTs })),
        shadowV5Pending: (await db.select().from(schema.shadowV5Signals)
          .where(eq(schema.shadowV5Signals.status, "PENDING")).orderBy(desc(schema.shadowV5Signals.id)))
          .map((s) => ({ pair: s.pair, signal: s.signal, signalTs: s.signalTs, evalTs: s.evalTs })),
        shadowV6Pending: (await db.select().from(schema.shadowV6Signals)
          .where(eq(schema.shadowV6Signals.status, "PENDING")).orderBy(desc(schema.shadowV6Signals.id)))
          .map((s) => ({ pair: s.pair, signal: s.signal, signalTs: s.signalTs, evalTs: s.evalTs })),
        performance: await (async () => {
          const summarize = (rows: { status: string }[]) => {
            const wins = rows.filter((r) => r.status === "WIN").length;
            const losses = rows.filter((r) => r.status === "LOSS").length;
            const draws = rows.filter((r) => r.status === "DRAW").length;
            return { wins, losses, draws,
              pending: rows.filter((r) => r.status === "PENDING").length,
              unresolved: rows.filter((r) => r.status === "UNRESOLVED").length,
              ...wilsonStats(wins, losses), expectancy80: expectancy80(wins, losses, draws) };
          };
          const hist = await db.select().from(schema.signalHistory);
          return {
            v3: summarize(hist.filter((h) => (h.strategy ?? "pre-v3-momentum") === STRATEGY_VERSION)),
            shadow: summarize(await db.select().from(schema.shadowSignals)),
            shadowV4: summarize(await db.select().from(schema.shadowV4Signals)),
            shadowV5: summarize(await db.select().from(schema.shadowV5Signals)),
            shadowV6: summarize(await db.select().from(schema.shadowV6Signals)),
          };
        })(),
      };
    },
  }),

  getPair: defineAction({
    description: "Returns candlestick OHLC, indicators and the current signal for one currency pair at one horizon.",
    request: z.object({ pair: z.string().regex(/^[A-Z]{6}$/), horizon: horizonSchema }),
    response: z.object({
      pair: z.string(), category: z.string(), price: z.number().nullable(),
      signal: z.enum(["UP", "DOWN", "WAIT"]), score: z.number().nullable(), confidence: z.number().nullable(),
      risk: z.string(), explanation: z.string(), feedTs: z.number().nullable(), fetchedAt: z.number(),
      latencyMs: z.number(), error: z.string().nullable(), sourceHost: z.string().nullable(),
      marketStatus: z.string(), marketLabel: z.string(), marketReason: z.string(),
      sourceAgeSec: z.number().nullable(), candleComplete: z.boolean().nullable(),
      completedCandles: z.number().nullable(), lastCandleTs: z.number().nullable(),
      candles: z.array(z.object({ ts: z.number(), open: z.number(), high: z.number(), low: z.number(), close: z.number() })),
    }),
    async handler(_ctx, args) {
      const started = Date.now();
      const base = { pair: args.pair, category: CATALOG_MAP.get(args.pair) ?? "Unknown", fetchedAt: started };
      if (!CATALOG_MAP.has(args.pair)) {
        return { ...base, price: null, signal: "WAIT" as const, score: null, confidence: null, risk: "unknown",
          explanation: "Pair is not in the verified catalog — no feed, no signal. WAIT.", feedTs: null,
          latencyMs: 0, error: "DATA UNAVAILABLE: unsupported pair.", sourceHost: null,
          marketStatus: "DATA_UNAVAILABLE", marketLabel: "Data unavailable", marketReason: "Unsupported pair — WAIT.",
          sourceAgeSec: null, candleComplete: false, completedCandles: 0, lastCandleTs: null, candles: [] };
      }
      try {
        // Same dual-host fresher-wins fallback as the scanner.
        const fetchChart = async (host: string) => {
          const url = `https://${host}/v8/finance/chart/${args.pair}=X?interval=${args.horizon}m&range=${rangeFor(args.horizon)}`;
          const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20_000) });
          if (!res.ok) throw new Error(`${host} HTTP ${res.status}`);
          const data = (await res.json()) as any;
          const result = data?.chart?.result?.[0];
          const quote = result?.indicators?.quote?.[0] ?? {};
          const stamps: number[] = result?.timestamp ?? [];
          const allCandles = stamps.map((ts, i) => ({ ts: ts * 1000, open: quote.open?.[i], high: quote.high?.[i], low: quote.low?.[i], close: quote.close?.[i] }))
            .filter((c) => [c.open, c.high, c.low, c.close].every((v) => typeof v === "number" && v > 0)) as { ts: number; open: number; high: number; low: number; close: number }[];
          const price = typeof result?.meta?.regularMarketPrice === "number" ? result.meta.regularMarketPrice : (allCandles[allCandles.length - 1]?.close ?? null);
          const feedTs = typeof result?.meta?.regularMarketTime === "number" ? result.meta.regularMarketTime * 1000 : null;
          if (!price || allCandles.length === 0) throw new Error(`${host} returned no candles for this pair.`);
          return { host, allCandles, price, feedTs };
        };
        const settled = await Promise.allSettled(FEED_HOSTS.map(fetchChart));
        const ok = settled.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
        if (!ok.length) throw new Error(`both feed hosts failed (${settled.map((r) => r.status === "rejected" ? String(r.reason).slice(0, 80) : "").join("; ")})`);
        const best = ok.reduce((a, b) => ((b.feedTs ?? -Infinity) > (a.feedTs ?? -Infinity)
          || ((b.feedTs ?? -Infinity) === (a.feedTs ?? -Infinity) && b.allCandles.length > a.allCandles.length)) ? b : a);
        const { allCandles, price, feedTs } = best;
        const candles = allCandles.slice(-120);
        // Same inputs as the scanner: last 200 completed closes.
        const completed = allCandles.filter((c) => c.ts % (args.horizon * 60_000) === 0 && c.ts + args.horizon * 60_000 <= Date.now());
        const d = decide(completed.map((c) => c.close));
        const cc = candleCompleteness(allCandles.map((c) => c.ts / 1000), args.horizon, Date.now());
        const mkt = classifyMarket({ pair: args.pair, feedTs, error: null, candleComplete: cc.complete, now: Date.now(), horizon: args.horizon });
        return { ...base, price, signal: mkt.tradable ? d.signal : "WAIT" as const, score: d.score, confidence: d.confidence,
          risk: d.risk, explanation: mkt.tradable ? d.explanation : `${mkt.label}: ${mkt.reason} ${d.explanation}`,
          feedTs, latencyMs: Date.now() - started, error: null, sourceHost: best.host,
          marketStatus: mkt.status, marketLabel: mkt.label, marketReason: mkt.reason, sourceAgeSec: mkt.sourceAgeSec,
          candleComplete: cc.complete, completedCandles: cc.completedCount, lastCandleTs: cc.lastCandleTs, candles };
      } catch (e) {
        return { ...base, price: null, signal: "WAIT" as const, score: null, confidence: null, risk: "unknown",
          explanation: "Feed error — signal suppressed to WAIT until reconnect.", feedTs: null,
          latencyMs: Date.now() - started, error: `DATA UNAVAILABLE: ${String(e).slice(0, 140)}`, sourceHost: null,
          ...(() => { const m = classifyMarket({ pair: args.pair, feedTs: null, error: "feed error", candleComplete: false, now: Date.now(), horizon: args.horizon });
            return { marketStatus: m.status, marketLabel: m.label, marketReason: m.reason, sourceAgeSec: null, candleComplete: false, completedCandles: 0, lastCandleTs: null }; })(),
          candles: [] };
      }
    },
  }),

  toggleFavorite: defineAction({
    description: "Adds or removes a currency pair from the owner's favorites.",
    request: z.object({ pair: z.string().regex(/^[A-Z]{6}$/) }),
    response: z.object({ pair: z.string(), favorite: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      if (!CATALOG_MAP.has(args.pair)) throw new Error("Unsupported pair.");
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.favorites).where(eq(schema.favorites.pair, args.pair));
      if (existing) { await db.delete(schema.favorites).where(eq(schema.favorites.pair, args.pair)); ctx.invalidateQueries(); return { pair: args.pair, favorite: false }; }
      await db.insert(schema.favorites).values({ pair: args.pair, createdAt: Date.now() });
      ctx.invalidateQueries();
      return { pair: args.pair, favorite: true };
    },
  }),

  saveSettings: defineAction({
    description: "Saves owner admin settings: timeframe, sound, stake and paper stop rules.",
    request: z.object({
      horizon: horizonSchema, sound: z.boolean(),
      stake: z.number().min(1).max(1000), maxDailyLoss: z.number().min(1).max(100000),
      maxConsecutiveLosses: z.number().int().min(1).max(50), maxTradesPerDay: z.number().int().min(1).max(500),
    }),
    response: settingsOut,
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      await loadSettings(ctx);
      await db.update(schema.settings).set({ horizon: args.horizon, sound: args.sound ? 1 : 0, stake: args.stake,
        maxDailyLoss: args.maxDailyLoss, maxConsecutiveLosses: args.maxConsecutiveLosses,
        maxTradesPerDay: args.maxTradesPerDay, updatedAt: Date.now() }).where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      return args;
    },
  }),

  logPaperTrade: defineAction({
    description: "Logs a virtual paper trade at the latest fresh feed price; blocked when the feed is stale or a stop rule is hit. Never executes a real trade.",
    request: z.object({ pair: z.string().regex(/^[A-Z]{6}$/), direction: z.enum(["UP", "DOWN"]), amount: z.number().min(1).max(1000), horizon: horizonSchema }),
    response: z.object({ trade: tradeOut }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const [snap] = await db.select().from(schema.snapshots)
        .where(and(eq(schema.snapshots.pair, args.pair), eq(schema.snapshots.horizon, args.horizon)));
      if (!snap || snap.price === null || snap.error) throw new Error("No fresh price for this pair — paper trade not logged.");
      const ageSec = snap.feedTs ? (Date.now() - snap.feedTs) / 1000 : Infinity;
      if (ageSec > staleLimitSec(args.horizon)) throw new Error(`Feed is stale (${Math.round(ageSec)}s old) — paper trade blocked.`);
      const settings = await loadSettings(ctx);
      const trades = await db.select().from(schema.paperTrades).orderBy(desc(schema.paperTrades.id)).limit(100);
      const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
      const today = trades.filter((t) => t.entryTs >= dayStart.getTime());
      if (today.length >= settings.maxTradesPerDay) throw new Error("Stop rule: max paper trades per day reached.");
      if (today.reduce((s, t) => s + (t.pnl ?? 0), 0) <= -Math.abs(settings.maxDailyLoss)) throw new Error("Stop rule: daily paper loss limit reached.");
      let consec = 0;
      for (const t of trades) { if (t.status === "LOSS") consec++; else if (t.status === "WIN") break; }
      if (consec >= settings.maxConsecutiveLosses) throw new Error("Stop rule: consecutive paper losses limit reached.");
      const now = Date.now();
      const [trade] = await db.insert(schema.paperTrades).values({
        pair: args.pair, direction: args.direction, amount: args.amount, horizon: args.horizon,
        entryPrice: snap.price, entryTs: now, expiryTs: now + args.horizon * 60_000, status: "OPEN",
        note: "Paper/demo only. Virtual payout assumption 80%.",
      }).returning();
      if (!trade) throw new Error("Could not log paper trade.");
      ctx.invalidateQueries();
      return { trade };
    },
  }),

  settlePaper: defineAction({
    description: "Fetches fresh prices and settles expired paper trades and pending signal-history rows.",
    request: z.object({ horizon: horizonSchema }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      try {
        const { rows } = await scanAll(args.horizon);
        const prices = new Map<string, ExitQuote[]>(rows.map((r) => [r.pair, [
          ...(r.price !== null ? [{ price: r.price, feedTs: r.feedTs, source: formatExitSource("regular", r.sourceHost) }] : []),
          ...(r.bars ?? []).map((b) => ({ price: b.close, feedTs: b.ts + args.horizon * 60_000, source: formatExitSource(`bar${args.horizon}m`, r.sourceHost) })),
        ]]));
        await settleWithPrices(ctx, prices);
        ctx.invalidateQueries();
        return { ok: true, message: "Settlement checked with fresh feed prices." };
      } catch (e) {
        return { ok: false, message: `Feed unreachable — nothing settled with fake prices. (${String(e).slice(0, 100)})` };
      }
    },
  }),

  resetPaper: defineAction({
    description: "Clears the owner's paper trade log (demo records only).",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      requireOwner(ctx);
      await ctx.db<typeof schema>().delete(schema.paperTrades);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getAdmin: defineAction({
    description: "Owner admin data: signal history with win/loss outcomes, history stats and feed coverage for export.",
    request: z.object({ limit: z.number().int().min(1).max(500).default(100) }),
    response: z.object({
      history: z.array(z.object({
        id: z.number(), pair: z.string(), horizon: z.number(), signal: z.enum(["UP", "DOWN"]),
        score: z.number().nullable(), confidence: z.number().nullable(), entryPrice: z.number(),
        exitPrice: z.number().nullable(), signalTs: z.number(), evalTs: z.number(),
        feedTs: z.number().nullable(), feedAgeSec: z.number().nullable(),
        candleTs: z.number().nullable(), settleTs: z.number().nullable(), exitFeedTs: z.number().nullable(),
        exitSource: z.string().nullable(), exitDeviationSec: z.number().nullable(),
        status: z.enum(["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"]), note: z.string().nullable(),
        strategy: z.string().nullable(),
      })),
      stats: z.object({ total: z.number(), wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable() }),
      segments: z.array(segmentOut),
      // v3-ONLY segment table (category/direction/score/feed age/hour/
      // session/horizon). The all-history segments above mix the pre-v3
      // error cohort; these do not. Multiple-testing caveat in Admin copy.
      v3Segments: z.array(segmentOut),
      // Every v3 UNRESOLVED row with reason/timestamps (missingness audit).
      unresolvedV3: z.array(z.object({
        id: z.number(), pair: z.string(), category: z.string(), signal: z.enum(["UP", "DOWN"]),
        entryPrice: z.number(), signalTs: z.number(), evalTs: z.number(),
        feedTs: z.number().nullable(), feedAgeSec: z.number().nullable(),
        settleTs: z.number().nullable(), note: z.string().nullable(),
      })),
      // SHADOW strong-signal tracker: separate table, separate stats.
      // Never merged into the v3 history/segments above.
      shadow: trackerOut,
      // SHADOW v4 quality-gate tracker: third separate table/stats.
      shadowV4: trackerOut,
      // SHADOW v5 calm-selection tracker: fourth separate table/stats,
      // preregistered before counting; session segments included.
      shadowV5: shadowV5TrackerOut,
      // SHADOW v6 turn-confirmation tracker: fifth separate table/stats,
      // preregistered before counting; session + turn-band segments included.
      shadowV6: shadowV6TrackerOut,
      // Settlement-delay diagnostics per tracker (manager follow-up):
      // pending/overdue counts and median settle delay, so delays are
      // visible instead of silently becoming UNRESOLVED.
      // Full audit (2026-12-25 reviewer order): reconciliation of V3 51%
      // cohort vs full-history totals, per-cohort counts, unresolved
      // reasons, identical-window comparisons, leakage/duplicate/missing
      // audit. Same object is embedded in the JSON bundle export.
      audit: z.any(),
      settlement: z.array(z.object({
        tracker: z.string(), pending: z.number(), overduePending: z.number(),
        oldestPendingEvalTs: z.number().nullable(), unresolved: z.number(),
        medianSettleDelaySec: z.number().nullable(),
      })),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const history = await db.select().from(schema.signalHistory).orderBy(desc(schema.signalHistory.id)).limit(args.limit);
      const all = await db.select().from(schema.signalHistory);
      const wins = all.filter((h) => h.status === "WIN").length;
      const losses = all.filter((h) => h.status === "LOSS").length;
      const segOf = (group: string, label: string, rs: { status: string }[]) => {
        const w = rs.filter((h) => h.status === "WIN").length;
        const l = rs.filter((h) => h.status === "LOSS").length;
        return { group, label, n: rs.length, wins: w, losses: l,
          draws: rs.filter((h) => h.status === "DRAW").length,
          pending: rs.filter((h) => h.status === "PENDING").length,
          unresolved: rs.filter((h) => h.status === "UNRESOLVED").length, ...wilsonStats(w, l) };
      };
      const dubaiHour = (ts: number) => new Date(ts + 4 * 3600_000).getUTCHours();
      const sessionOf = (ts: number) => {
        const h = dubaiHour(ts);
        return h >= 4 && h < 12 ? "Asia (04-12 Dubai)" : h >= 12 && h < 17 ? "Europe (12-17 Dubai)"
          : h >= 17 ? "US overlap (17-24 Dubai)" : "Late (00-04 Dubai)";
      };
      const ageBucket = (h: (typeof all)[number]) => {
        if (!h.feedTs) return "no feed ts";
        const a = (h.signalTs - h.feedTs) / 1000;
        return a <= 5 ? "feed <=5s" : a <= 15 ? "feed 5-15s" : a <= 30 ? "feed 15-30s" : "feed >30s";
      };
      const by = (group: string, key: (h: (typeof all)[number]) => string) => {
        const labels = [...new Set(all.map(key))].sort();
        return labels.map((label) => segOf(group, label, all.filter((h) => key(h) === label)));
      };
      // Shadow-flip counterfactual: what the opposite direction would have
      // scored on the exact same entries/exits (draws/pending unchanged).
      // Shown so the inversion hypothesis is judged on evidence, and so a
      // future flip can never hide the losing arm.
      const flipped = (rs: typeof all) => rs.map((h) => ({ ...h,
        status: h.status === "WIN" ? "LOSS" as const : h.status === "LOSS" ? "WIN" as const : h.status }));
      const stratKey = (h: (typeof all)[number]) => h.strategy ?? "pre-v3-momentum";
      const segments = [
        segOf("All", "All signals", all),
        ...by("Strategy", stratKey),
        ...[...new Set(all.map(stratKey))].sort().map((k) =>
          segOf("Shadow flip (counterfactual)", k, flipped(all.filter((h) => stratKey(h) === k)))),
        ...by("Direction", (h) => h.signal),
        ...by("Timeframe", (h) => `${h.horizon}m`),
        ...by("Score", (h) => `score ${h.score ?? "?"}`),
        ...by("Category", (h) => CATALOG_MAP.get(h.pair) ?? "Unknown"),
        ...by("Feed freshness", ageBucket),
        ...by("Pair", (h) => `${h.pair.slice(0, 3)}/${h.pair.slice(3)}`)
          .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)),
      ];
      // v3-only segments: the frozen audit cohort, never mixed with pre-v3.
      const v3 = all.filter((h) => stratKey(h) === STRATEGY_VERSION);
      const byV3 = (group: string, key: (h: (typeof all)[number]) => string) =>
        [...new Set(v3.map(key))].sort().map((label) => segOf(group, label, v3.filter((h) => key(h) === label)));
      const v3Segments = [
        segOf("v3", "All v3 signals", v3),
        ...byV3("v3 category", (h) => CATALOG_MAP.get(h.pair) ?? "Unknown"),
        ...byV3("v3 direction", (h) => h.signal),
        ...byV3("v3 score", (h) => `score ${h.score ?? "?"}`),
        ...byV3("v3 feed age", ageBucket),
        ...byV3("v3 hour (Dubai)", (h) => `${String(dubaiHour(h.signalTs)).padStart(2, "0")}:00`),
        ...byV3("v3 session", (h) => sessionOf(h.signalTs)),
        ...byV3("v3 horizon", (h) => `${h.horizon}m`),
      ];
      const unresolvedV3 = v3.filter((h) => h.status === "UNRESOLVED")
        .sort((a, b) => a.id - b.id)
        .map((h) => ({ id: h.id, pair: h.pair, category: CATALOG_MAP.get(h.pair) ?? "Unknown",
          signal: h.signal, entryPrice: h.entryPrice, signalTs: h.signalTs, evalTs: h.evalTs,
          feedTs: h.feedTs, feedAgeSec: h.feedAgeSec, settleTs: h.settleTs, note: h.note }));
      const tracker = <T extends { status: string; signal: string; category: string; signalTs: number; feedAgeSec: number | null; session?: string | null }>(
        strategy: string, rows: T[], label: string) => {
        const w = rows.filter((h) => h.status === "WIN").length;
        const l = rows.filter((h) => h.status === "LOSS").length;
        const dr = rows.filter((h) => h.status === "DRAW").length;
        const byRows = (group: string, key: (h: T) => string) =>
          [...new Set(rows.map(key))].sort().map((lab) => segOf(group, lab, rows.filter((h) => key(h) === lab)));
        return {
          strategy,
          stats: { total: rows.length, wins: w, losses: l, draws: dr,
            pending: rows.filter((h) => h.status === "PENDING").length,
            unresolved: rows.filter((h) => h.status === "UNRESOLVED").length,
            ...wilsonStats(w, l), expectancy80: expectancy80(w, l, dr) },
          segments: [
            segOf(label, `All ${label} signals`, rows),
            ...byRows(`${label} direction`, (h) => h.signal),
            ...byRows(`${label} category`, (h) => h.category),
            ...byRows(`${label} feed age`, (h) => h.feedAgeSec === null ? "unknown"
              : h.feedAgeSec <= 5 ? "feed <=5s" : h.feedAgeSec <= 15 ? "feed 5-15s" : "feed >15s"),
            ...byRows(`${label} hour (Dubai)`, (h) => `${String(dubaiHour(h.signalTs)).padStart(2, "0")}:00`),
            ...byRows(`${label} session`, (h) => sessionOf(h.signalTs)),
          ],
          history: [...rows].reverse().slice(0, args.limit).map((h) => ({ ...h, session: h.session ?? null })),
        };
      };
      const shadowAll = await db.select().from(schema.shadowSignals).orderBy(asc(schema.shadowSignals.id));
      const shadow = tracker(SHADOW_STRATEGY_VERSION, shadowAll, "Shadow");
      const shadowV4All = await db.select().from(schema.shadowV4Signals).orderBy(asc(schema.shadowV4Signals.id));
      const shadowV4 = tracker(SHADOW_V4_STRATEGY_VERSION, shadowV4All, "Shadow v4");
      const shadowV5All = await db.select().from(schema.shadowV5Signals).orderBy(asc(schema.shadowV5Signals.id));
      const v5Base = tracker(SHADOW_V5_STRATEGY_VERSION, shadowV5All, "Shadow v5");
      // v5-only extra segments: recorded session and calm-band position
      // (avgMoveBps from stored gates). Reporting only; neither was a gate
      // beyond the preregistered band, and no segment is cherry-picked.
      const v5VolBand = (h: (typeof shadowV5All)[number]) => {
        try {
          const g = JSON.parse(h.gates ?? "{}") as { avgMoveBps?: number };
          const v = g.avgMoveBps;
          return typeof v !== "number" ? "avgMove unknown"
            : v < 1.2 ? "avgMove 0.6-1.2bp" : v < 1.8 ? "avgMove 1.2-1.8bp" : "avgMove 1.8-2.5bp";
        } catch { return "avgMove unknown"; }
      };
      const byV5 = (group: string, key: (h: (typeof shadowV5All)[number]) => string) =>
        [...new Set(shadowV5All.map(key))].sort().map((lab) => segOf(group, lab, shadowV5All.filter((h) => key(h) === lab)));
      const shadowV5 = {
        ...v5Base,
        segments: [
          ...v5Base.segments,
          ...byV5("Shadow v5 recorded session", (h) => h.session ?? "unknown"),
          ...byV5("Shadow v5 calm band", v5VolBand),
        ],
        preregisteredAt: SHADOW_V5_PREREGISTERED_AT,
        preregisteredAtIso: new Date(SHADOW_V5_PREREGISTERED_AT).toISOString(),
        targetDecided: SHADOW_V5_TARGET_DECIDED,
        hypothesis: SHADOW_V5_HYPOTHESIS,
      };
      const shadowV6All = await db.select().from(schema.shadowV6Signals).orderBy(asc(schema.shadowV6Signals.id));
      const v6Base = tracker(SHADOW_V6_STRATEGY_VERSION, shadowV6All, "Shadow v6");
      // v6-only extra segments: recorded session and turn-size band
      // (turnBps from stored gates). Reporting only; no segment is
      // cherry-picked into a rule change (any change = new version).
      const v6TurnBand = (h: (typeof shadowV6All)[number]) => {
        try {
          const g = JSON.parse(h.gates ?? "{}") as { turnBps?: number };
          const v = g.turnBps;
          return typeof v !== "number" ? "turn unknown"
            : v < 1 ? "turn 0.2-1bp" : v < 3 ? "turn 1-3bp" : "turn 3-6bp";
        } catch { return "turn unknown"; }
      };
      const byV6 = (group: string, key: (h: (typeof shadowV6All)[number]) => string) =>
        [...new Set(shadowV6All.map(key))].sort().map((lab) => segOf(group, lab, shadowV6All.filter((h) => key(h) === lab)));
      const shadowV6 = {
        ...v6Base,
        segments: [
          ...v6Base.segments,
          ...byV6("Shadow v6 recorded session", (h) => h.session ?? "unknown"),
          ...byV6("Shadow v6 turn band", v6TurnBand),
        ],
        preregisteredAt: SHADOW_V6_PREREGISTERED_AT,
        preregisteredAtIso: new Date(SHADOW_V6_PREREGISTERED_AT).toISOString(),
        targetDecided: SHADOW_V6_TARGET_DECIDED,
        hypothesis: SHADOW_V6_HYPOTHESIS,
      };
      const settleDiag = (tracker: string, rows: { status: string; evalTs: number; settleTs: number | null }[]) => {
        const pend = rows.filter((r) => r.status === "PENDING");
        const delays = rows.filter((r) => r.settleTs !== null && r.status !== "PENDING")
          .map((r) => ((r.settleTs as number) - r.evalTs) / 1000).sort((a, b) => a - b);
        const median = delays.length ? delays[Math.floor(delays.length / 2)] ?? null : null;
        return { tracker, pending: pend.length,
          overduePending: pend.filter((r) => r.evalTs < Date.now()).length,
          oldestPendingEvalTs: pend.length ? Math.min(...pend.map((r) => r.evalTs)) : null,
          unresolved: rows.filter((r) => r.status === "UNRESOLVED").length,
          medianSettleDelaySec: median === null ? null : Math.round(median) };
      };
      const settlement = [
        settleDiag("v3", all), settleDiag("shadow-strong", shadowAll),
        settleDiag("shadow v4", shadowV4All), settleDiag("shadow v5", shadowV5All),
        settleDiag("shadow v6", shadowV6All),
      ];
      return { history, segments, v3Segments, unresolvedV3, shadow, shadowV4, shadowV5, shadowV6, settlement,
        audit: buildAuditReport({ v3History: all, shadow: shadowAll, shadowV4: shadowV4All, shadowV5: shadowV5All, shadowV6: shadowV6All }, Date.now()), stats: { total: all.length, wins, losses,
        draws: all.filter((h) => h.status === "DRAW").length,
        pending: all.filter((h) => h.status === "PENDING").length,
        unresolved: all.filter((h) => h.status === "UNRESOLVED").length,
        winRate: wins + losses ? Math.round((wins / (wins + losses)) * 1000) / 10 : null } };
    },
  }),

  exportSignalHistory: defineAction({
    description: "Owner-only export of ALL signal history rows (not the latest 100) as CSV or JSON with every stored field; paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]) }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      // No limit: every recorded row, oldest first.
      const rows = await db.select().from(schema.signalHistory).orderBy(asc(schema.signalHistory.id));
      // Independent count query so the client/test can prove export == history.
      const ids = await db.select({ id: schema.signalHistory.id }).from(schema.signalHistory);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const content = args.format === "csv" ? serializeHistoryCsv(rows) : serializeHistoryJson(rows, exportedAt);
      return {
        format: args.format,
        filename: `cortex-signal-history-full-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content,
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),

  exportShadowHistory: defineAction({
    description: "Owner-only export of ALL SHADOW strong-signal rows (separate tracker) as CSV or JSON; never mixed with the frozen v3 audit. Paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]) }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.shadowSignals).orderBy(asc(schema.shadowSignals.id));
      const ids = await db.select({ id: schema.shadowSignals.id }).from(schema.shadowSignals);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const content = args.format === "csv" ? serializeShadowCsv(rows) : serializeShadowJson(rows, exportedAt);
      return {
        format: args.format,
        filename: `cortex-shadow-strong-history-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content,
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),
  exportShadowV4History: defineAction({
    description: "Owner-only export of ALL SHADOW v4 quality-gate rows (separate preregistered tracker) as CSV or JSON with SHA-256; never mixed with v3 or shadow-strong. Paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]) }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.shadowV4Signals).orderBy(asc(schema.shadowV4Signals.id));
      const ids = await db.select({ id: schema.shadowV4Signals.id }).from(schema.shadowV4Signals);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const content = args.format === "csv" ? serializeShadowV4Csv(rows) : serializeShadowV4Json(rows, exportedAt);
      return {
        format: args.format,
        filename: `cortex-shadow-v4-history-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content,
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),
  exportShadowV5History: defineAction({
    description: "Owner-only export of ALL SHADOW v5 calm-selection rows (separate preregistered tracker, with session and preregistration timestamp) as CSV or JSON with SHA-256; never mixed with v3, shadow-strong or v4. Paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]) }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.shadowV5Signals).orderBy(asc(schema.shadowV5Signals.id));
      const ids = await db.select({ id: schema.shadowV5Signals.id }).from(schema.shadowV5Signals);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const content = args.format === "csv" ? serializeShadowV5Csv(rows) : serializeShadowV5Json(rows, exportedAt);
      return {
        format: args.format,
        filename: `cortex-shadow-v5-history-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content,
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),
  exportShadowV6History: defineAction({
    description: "Owner-only export of ALL SHADOW v6 turn-confirmation rows (separate preregistered tracker, with session and preregistration timestamp) as CSV or JSON with SHA-256; never mixed with v3, shadow-strong, v4 or v5. Paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]) }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.shadowV6Signals).orderBy(asc(schema.shadowV6Signals.id));
      const ids = await db.select({ id: schema.shadowV6Signals.id }).from(schema.shadowV6Signals);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const content = args.format === "csv" ? serializeShadowV6Csv(rows) : serializeShadowV6Json(rows, exportedAt);
      return {
        format: args.format,
        filename: `cortex-shadow-v6-history-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content,
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),
  exportAllTrackers: defineAction({
    description: "Owner-only ONE-FILE bundle of all paper trackers as JSON (separate sections, per-cohort counts, full audit: reconciliation, unresolved reasons, identical-window comparisons, leakage/duplicate/missing) or CSV (tracker column on every row), with SHA-256. Paper/demo only, NOT APPROVED.",
    request: z.object({ format: z.enum(["csv", "json"]).default("json") }),
    response: z.object({
      format: z.enum(["csv", "json"]), filename: z.string(), contentType: z.string(),
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(), sha256: z.string(),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const [v3, shadow, v4, v5, v6] = await Promise.all([
        db.select().from(schema.signalHistory).orderBy(asc(schema.signalHistory.id)),
        db.select().from(schema.shadowSignals).orderBy(asc(schema.shadowSignals.id)),
        db.select().from(schema.shadowV4Signals).orderBy(asc(schema.shadowV4Signals.id)),
        db.select().from(schema.shadowV5Signals).orderBy(asc(schema.shadowV5Signals.id)),
        db.select().from(schema.shadowV6Signals).orderBy(asc(schema.shadowV6Signals.id)),
      ]);
      const exportedAt = Date.now();
      const date = new Date(exportedAt).toISOString().slice(0, 10);
      const sections = [
        { name: "v3_signal_history", strategy: STRATEGY_VERSION, rows: v3.map(historyExportRecord) },
        { name: "shadow_strong", strategy: SHADOW_STRATEGY_VERSION, rows: shadow.map(shadowExportRecord) },
        { name: "shadow_v4", strategy: SHADOW_V4_STRATEGY_VERSION, rows: v4.map(shadowV4ExportRecord) },
        { name: "shadow_v5", strategy: SHADOW_V5_STRATEGY_VERSION, rows: v5.map(shadowV5ExportRecord) },
        { name: "shadow_v6", strategy: SHADOW_V6_STRATEGY_VERSION, rows: v6.map(shadowV6ExportRecord) },
      ];
      const audit = buildAuditReport({ v3History: v3, shadow, shadowV4: v4, shadowV5: v5, shadowV6: v6 }, exportedAt);
      const content = args.format === "csv"
        ? serializeAllTrackersCsv(sections.map((sec) => ({ name: sec.name, rows: sec.rows as Record<string, string|number|null>[] })))
        : serializeAllTrackersBundle(sections, exportedAt, audit);
      const total = v3.length + shadow.length + v4.length + v5.length + v6.length;
      return {
        format: args.format,
        filename: `cortex-all-trackers-bundle-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content, rowCount: total, historyCount: total, exportedAt,
        sha256: await sha256Hex(content),
      };
    },
  }),
} satisfies ActionsModule;

// Pure helpers exported for reproducible diagnosis tests.
export const __test = { decide, staleLimitSec, completedCloses, exposures, exitInWindow, settleWindowMs, settleDecision, wilsonStats, expectancy80, historyExportRecord, serializeHistoryCsv, serializeHistoryJson, HISTORY_EXPORT_COLUMNS, shadowDecision, SHADOW_FILTERS, SHADOW_STRATEGY_VERSION, shadowExportRecord, serializeShadowCsv, serializeShadowJson, SHADOW_EXPORT_COLUMNS, shadowV4Decision, SHADOW_V4_FILTERS, SHADOW_V4_STRATEGY_VERSION, serializeShadowV4Csv, serializeShadowV4Json, shadowV5Decision, selectShadowV5Candidates, sessionLabelDubai, isShadowV5CountingOpen, SHADOW_V5_FILTERS, SHADOW_V5_STRATEGY_VERSION, SHADOW_V5_PREREGISTERED_AT, SHADOW_V5_TARGET_DECIDED, serializeShadowV5Csv, serializeShadowV5Json, SHADOW_V5_EXPORT_COLUMNS, shadowV6Decision, selectShadowV6Candidates, isShadowV6CountingOpen, SHADOW_V6_FILTERS, SHADOW_V6_STRATEGY_VERSION, SHADOW_V6_PREREGISTERED_AT, SHADOW_V6_TARGET_DECIDED, serializeShadowV6Csv, serializeShadowV6Json, SHADOW_V6_EXPORT_COLUMNS, coverageCounts, isSettlementDueSoon, pickExitQuote, formatExitSource, exitDeviationSec, EXIT_SOURCE_NOTE, shadowV4ExportRecord, shadowV5ExportRecord, shadowV6ExportRecord, serializeAllTrackersBundle, serializeAllTrackersCsv, ALL_TRACKERS_CSV_COLUMNS, classifyMarket, holidayForPair, isFxWeekendClosed, candleCompleteness, cohortStats, unresolvedReason, auditTracker, identicalWindow, reconcileV3, buildAuditReport, mergeSparkRow, mergeHostResults, FEED_HOSTS };
