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
    else reasons.push("confluence: price/SMA20 + RSI zone + momentum + volatility all agree");
  }
  const risk = ind.rsi14 >= 70 || ind.rsi14 <= 30 ? "high" : Math.abs(score) === 2 ? "medium" : "low";
  return { signal, score, confidence, risk, explanation: `${reasons.join("; ")} (score ${score})`, indicators: ind };
}

// ---------- Yahoo fetch ----------
type SparkRow = { pair: string; price: number | null; feedTs: number | null; closes: number[]; error: string | null };

// Indicators run on COMPLETED candles only. Yahoo appends a live tick as the
// final point and the last aligned bar is still forming; including either
// repaints the signal intra-candle (bad candle alignment in the diagnosis).
function completedCloses(closes: number[], stamps: number[], horizon: number, nowMs: number): number[] {
  if (stamps.length !== closes.length) return closes.slice(0, -1);
  const barSec = horizon * 60, nowSec = nowMs / 1000;
  return closes.filter((_, i) => { const ts = stamps[i] ?? 0; return ts % barSec === 0 && ts + barSec <= nowSec; });
}

async function fetchSparkBatch(pairs: string[], horizon: number): Promise<SparkRow[]> {
  const symbols = pairs.map((p) => `${p}=X`).join(",");
  const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(symbols)}&range=${rangeFor(horizon)}&interval=${horizon}m`;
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
      const price = typeof meta?.regularMarketPrice === "number" ? meta.regularMarketPrice : (closes[closes.length - 1] ?? null);
      const feedTs = typeof meta?.regularMarketTime === "number" ? meta.regularMarketTime * 1000 : null;
      if (!price || closes.length === 0) return { pair, price: null, feedTs, closes: [], error: "DATA UNAVAILABLE: feed returned no series for this pair." };
      return { pair, price, feedTs, closes, error: null };
    } catch {
      return { pair, price: null, feedTs: null, closes: [], error: "DATA UNAVAILABLE: unreadable feed response." };
    }
  });
}

async function scanAll(horizon: number): Promise<{ rows: SparkRow[]; latencyMs: number }> {
  const started = Date.now();
  const chunks: string[][] = [];
  for (let i = 0; i < CATALOG.length; i += 20) chunks.push(CATALOG.slice(i, i + 20).map((c) => c.pair));
  const settled = await Promise.allSettled(chunks.map((c) => fetchSparkBatch(c, horizon)));
  const rows: SparkRow[] = [];
  settled.forEach((s, i) => {
    if (s.status === "fulfilled") rows.push(...s.value);
    else for (const pair of chunks[i] ?? []) rows.push({ pair, price: null, feedTs: null, closes: [], error: `DATA UNAVAILABLE: feed request failed (${String(s.reason).slice(0, 120)}).` });
  });
  return { rows, latencyMs: Date.now() - started };
}

// ---------- Shared row shaping / settlement ----------
const pairOut = z.object({
  pair: z.string(), category: z.string(), price: z.number().nullable(),
  signal: z.enum(["UP", "DOWN", "WAIT"]), score: z.number().nullable(),
  confidence: z.number().nullable(), risk: z.string(), explanation: z.string(),
  feedTs: z.number().nullable(), fetchedAt: z.number(), latencyMs: z.number().nullable(),
  error: z.string().nullable(), favorite: z.boolean(),
  indicators: z.object({ sma20: z.number(), sma50: z.number(), ema12: z.number(), ema26: z.number(), rsi14: z.number(), macdHist: z.number(), points: z.number() }).nullable(),
});
const tradeOut = z.object({
  id: z.number(), pair: z.string(), direction: z.enum(["UP", "DOWN"]), amount: z.number(),
  horizon: z.number(), entryPrice: z.number(), exitPrice: z.number().nullable(),
  entryTs: z.number(), expiryTs: z.number(), status: z.enum(["OPEN", "WIN", "LOSS", "DRAW", "VOID"]),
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
const settleWindowMs = (horizon: number) => Math.max(5 * 60_000, 2 * horizon * 60_000);
function exitInWindow(feedTs: number | null, expiryTs: number, horizon: number): boolean {
  return feedTs !== null && feedTs >= expiryTs - 30_000 && feedTs <= expiryTs + settleWindowMs(horizon);
}

async function settleWithPrices(ctx: Ctx, prices: Map<string, { price: number; feedTs: number | null }>) {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const open = await db.select().from(schema.paperTrades).where(eq(schema.paperTrades.status, "OPEN"));
  for (const t of open) {
    if (t.expiryTs > now) continue;
    const p = prices.get(t.pair);
    if (!p || !exitInWindow(p.feedTs, t.expiryTs, t.horizon)) {
      const missed = now > t.expiryTs + settleWindowMs(t.horizon);
      await db.update(schema.paperTrades).set(missed
        ? { status: "VOID" as const, pnl: 0, note: "VOID: settlement window missed (no in-window exit price); not counted as win or loss." }
        : { note: "Settlement pending: waiting for an in-window fresh exit price." }).where(eq(schema.paperTrades.id, t.id));
      continue;
    }
    const won = (t.direction === "UP" && p.price > t.entryPrice) || (t.direction === "DOWN" && p.price < t.entryPrice);
    const status = p.price === t.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    const pnl = status === "DRAW" ? 0 : won ? Math.round(t.amount * 0.8 * 100) / 100 : -t.amount;
    await db.update(schema.paperTrades).set({ exitPrice: p.price, status, pnl, note: "Settled with fresh feed price (virtual payout 80% assumption)." }).where(eq(schema.paperTrades.id, t.id));
  }
  // Signal history evaluation
  const pending = await db.select().from(schema.signalHistory).where(eq(schema.signalHistory.status, "PENDING"));
  for (const h of pending) {
    if (h.evalTs > now) continue;
    const p = prices.get(h.pair);
    if (!p || !exitInWindow(p.feedTs, h.evalTs, h.horizon)) {
      if (now > h.evalTs + settleWindowMs(h.horizon))
        await db.update(schema.signalHistory).set({ status: "UNRESOLVED", settleTs: now, note: "Settlement window missed; not labeled win/loss." }).where(eq(schema.signalHistory.id, h.id));
      continue;
    }
    const won = (h.signal === "UP" && p.price > h.entryPrice) || (h.signal === "DOWN" && p.price < h.entryPrice);
    const status = p.price === h.entryPrice ? "DRAW" as const : won ? "WIN" as const : "LOSS" as const;
    await db.update(schema.signalHistory).set({ exitPrice: p.price, status, settleTs: now, exitFeedTs: p.feedTs }).where(eq(schema.signalHistory.id, h.id));
  }
}

// Correlated-cluster dedupe (owner order 2026-12-24): 188 pairs share 8+
// currencies, so one USD move used to record dozens of near-identical
// signals in one scan (largest batch: 74 at one second), inflating n and
// correlating outcomes. Per candle bucket, each currency-direction exposure
// (e.g. USD-short) may be recorded only once; strongest/freshest wins.
function exposures(pair: string, signal: string): string[] {
  const dir = signal === "UP" ? 1 : -1;
  return [`${pair.slice(0, 3)}:${dir}`, `${pair.slice(3)}:${-dir}`];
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
      candleTs: bucketStart, status: "PENDING",
    });
  }
  // Prune history older than 30 days
  await db.delete(schema.signalHistory).where(lt(schema.signalHistory.signalTs, now - 30 * 24 * 3600_000));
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
  "exit_feed_ts", "exit_feed_time_iso", "status", "note",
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
    status: h.status, note: h.note,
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
    status_note: "NOT APPROVED — paper/demo signal history export; no real-money trading.",
    row_count: rows.length,
    columns: [...HISTORY_EXPORT_COLUMNS],
    signal_history: rows.map(historyExportRecord),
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
      coverage: z.object({ total: z.number(), fresh: z.number(), stale: z.number(), unavailable: z.number(), up: z.number(), down: z.number(), wait: z.number(), avgFeedAgeSec: z.number().nullable() }),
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

      if (isOwner && (!cacheFresh || args.force)) {
        try {
          const { rows, latencyMs } = await scanAll(args.horizon);
          scanLatencyMs = latencyMs;
          const fetchedAt = Date.now();
          const values = rows.map((r) => {
            const d = r.error ? { signal: "WAIT" as const, score: null, confidence: null, risk: "unknown", explanation: r.error, indicators: null } : decide(r.closes);
            const feedAgeSec = r.feedTs ? (fetchedAt - r.feedTs) / 1000 : null;
            const stale = feedAgeSec === null || feedAgeSec > staleLimitSec(args.horizon);
            return {
              pair: r.pair, horizon: args.horizon, price: r.price,
              signal: stale ? "WAIT" as const : d.signal, score: d.score, confidence: d.confidence,
              risk: d.risk, explanation: stale && !r.error ? `Stale feed (age ${feedAgeSec === null ? "unknown" : Math.round(feedAgeSec) + "s"}) — signal suppressed to WAIT. ${d.explanation}` : d.explanation,
              indicators: JSON.stringify(d.indicators), feedTs: r.feedTs, fetchedAt, latencyMs, error: r.error,
            };
          });
          await db.delete(schema.snapshots).where(eq(schema.snapshots.horizon, args.horizon));
          for (let i = 0; i < values.length; i += 50) await db.insert(schema.snapshots).values(values.slice(i, i + 50));
          const prices = new Map(rows.filter((r) => r.price !== null).map((r) => [r.pair, { price: r.price as number, feedTs: r.feedTs }]));
          await settleWithPrices(ctx, prices);
          await recordHistory(ctx, args.horizon, values);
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
        if (!s) return { pair, category, price: null, signal: "WAIT" as const, score: null, confidence: null,
          risk: "unknown", explanation: "Not scanned yet — WAIT.", feedTs: null, fetchedAt: 0, latencyMs: null,
          error: "DATA UNAVAILABLE: no scan result yet.", favorite: favs.has(pair), indicators: null };
        let indicators = null;
        try { indicators = JSON.parse(s.indicators); } catch { indicators = null; }
        return { pair, category, price: s.price, signal: s.signal, score: s.score, confidence: s.confidence,
          risk: s.risk, explanation: s.explanation, feedTs: s.feedTs, fetchedAt: s.fetchedAt,
          latencyMs: s.latencyMs, error: s.error, favorite: favs.has(pair), indicators };
      });
      const ages = pairs.filter((p) => p.feedTs).map((p) => (now - (p.feedTs as number)) / 1000);
      const coverage = {
        total: pairs.length,
        fresh: pairs.filter((p) => p.feedTs && (now - p.feedTs) / 1000 <= staleLimitSec(args.horizon) && !p.error).length,
        stale: pairs.filter((p) => p.feedTs && (now - p.feedTs) / 1000 > staleLimitSec(args.horizon)).length,
        unavailable: pairs.filter((p) => p.error || !p.feedTs).length,
        up: pairs.filter((p) => p.signal === "UP").length,
        down: pairs.filter((p) => p.signal === "DOWN").length,
        wait: pairs.filter((p) => p.signal === "WAIT").length,
        avgFeedAgeSec: ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null,
      };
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
      latencyMs: z.number(), error: z.string().nullable(),
      candles: z.array(z.object({ ts: z.number(), open: z.number(), high: z.number(), low: z.number(), close: z.number() })),
    }),
    async handler(_ctx, args) {
      const started = Date.now();
      const base = { pair: args.pair, category: CATALOG_MAP.get(args.pair) ?? "Unknown", fetchedAt: started };
      if (!CATALOG_MAP.has(args.pair)) {
        return { ...base, price: null, signal: "WAIT" as const, score: null, confidence: null, risk: "unknown",
          explanation: "Pair is not in the verified catalog — no feed, no signal. WAIT.", feedTs: null,
          latencyMs: 0, error: "DATA UNAVAILABLE: unsupported pair.", candles: [] };
      }
      try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${args.pair}=X?interval=${args.horizon}m&range=${rangeFor(args.horizon)}`;
        const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
        const data = (await res.json()) as any;
        const result = data?.chart?.result?.[0];
        const quote = result?.indicators?.quote?.[0] ?? {};
        const stamps: number[] = result?.timestamp ?? [];
        const allCandles = stamps.map((ts, i) => ({ ts: ts * 1000, open: quote.open?.[i], high: quote.high?.[i], low: quote.low?.[i], close: quote.close?.[i] }))
          .filter((c) => [c.open, c.high, c.low, c.close].every((v) => typeof v === "number" && v > 0)) as { ts: number; open: number; high: number; low: number; close: number }[];
        const candles = allCandles.slice(-120);
        const price = typeof result?.meta?.regularMarketPrice === "number" ? result.meta.regularMarketPrice : (candles[candles.length - 1]?.close ?? null);
        const feedTs = typeof result?.meta?.regularMarketTime === "number" ? result.meta.regularMarketTime * 1000 : null;
        if (!price || candles.length === 0) throw new Error("Feed returned no candles for this pair.");
        // Same inputs as the scanner: last 200 completed closes.
        const completed = allCandles.filter((c) => c.ts % (args.horizon * 60_000) === 0 && c.ts + args.horizon * 60_000 <= Date.now());
        const d = decide(completed.map((c) => c.close));
        const ageSec = feedTs ? (Date.now() - feedTs) / 1000 : null;
        const stale = ageSec === null || ageSec > staleLimitSec(args.horizon);
        return { ...base, price, signal: stale ? "WAIT" as const : d.signal, score: d.score, confidence: d.confidence,
          risk: d.risk, explanation: stale ? `Stale feed (age ${ageSec === null ? "unknown" : Math.round(ageSec) + "s"}) — WAIT. ${d.explanation}` : d.explanation,
          feedTs, latencyMs: Date.now() - started, error: null, candles };
      } catch (e) {
        return { ...base, price: null, signal: "WAIT" as const, score: null, confidence: null, risk: "unknown",
          explanation: "Feed error — signal suppressed to WAIT until reconnect.", feedTs: null,
          latencyMs: Date.now() - started, error: `DATA UNAVAILABLE: ${String(e).slice(0, 140)}`, candles: [] };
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
        const prices = new Map(rows.filter((r) => r.price !== null).map((r) => [r.pair, { price: r.price as number, feedTs: r.feedTs }]));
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
        status: z.enum(["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"]), note: z.string().nullable(),
      })),
      stats: z.object({ total: z.number(), wins: z.number(), losses: z.number(), draws: z.number(), pending: z.number(), unresolved: z.number(), winRate: z.number().nullable() }),
      segments: z.array(z.object({
        group: z.string(), label: z.string(), n: z.number(), wins: z.number(), losses: z.number(),
        draws: z.number(), pending: z.number(), unresolved: z.number(),
        winRate: z.number().nullable(), ciLow: z.number().nullable(), ciHigh: z.number().nullable(),
      })),
    }),
    async handler(ctx, args) {
      requireOwner(ctx);
      const db = ctx.db<typeof schema>();
      const history = await db.select().from(schema.signalHistory).orderBy(desc(schema.signalHistory.id)).limit(args.limit);
      const all = await db.select().from(schema.signalHistory);
      const wins = all.filter((h) => h.status === "WIN").length;
      const losses = all.filter((h) => h.status === "LOSS").length;
      const wilson = (w: number, n: number) => {
        if (!n) return { winRate: null, ciLow: null, ciHigh: null };
        const z = 1.96, ph = w / n, d = 1 + (z * z) / n;
        const c = ph + (z * z) / (2 * n), m = z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n));
        const r1 = (x: number) => Math.round(x * 1000) / 10;
        return { winRate: r1(ph), ciLow: r1((c - m) / d), ciHigh: r1((c + m) / d) };
      };
      const segOf = (group: string, label: string, rs: typeof all) => {
        const w = rs.filter((h) => h.status === "WIN").length;
        const l = rs.filter((h) => h.status === "LOSS").length;
        return { group, label, n: rs.length, wins: w, losses: l,
          draws: rs.filter((h) => h.status === "DRAW").length,
          pending: rs.filter((h) => h.status === "PENDING").length,
          unresolved: rs.filter((h) => h.status === "UNRESOLVED").length, ...wilson(w, w + l) };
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
      const segments = [
        segOf("All", "All signals", all),
        ...by("Direction", (h) => h.signal),
        ...by("Timeframe", (h) => `${h.horizon}m`),
        ...by("Score", (h) => `score ${h.score ?? "?"}`),
        ...by("Category", (h) => CATALOG_MAP.get(h.pair) ?? "Unknown"),
        ...by("Feed freshness", ageBucket),
        ...by("Pair", (h) => `${h.pair.slice(0, 3)}/${h.pair.slice(3)}`)
          .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)),
      ];
      return { history, segments, stats: { total: all.length, wins, losses,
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
      content: z.string(), rowCount: z.number(), historyCount: z.number(), exportedAt: z.number(),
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
      return {
        format: args.format,
        filename: `cortex-signal-history-full-${date}.${args.format}`,
        contentType: args.format === "csv" ? "text/csv" : "application/json",
        content: args.format === "csv" ? serializeHistoryCsv(rows) : serializeHistoryJson(rows, exportedAt),
        rowCount: rows.length,
        historyCount: ids.length,
        exportedAt,
      };
    },
  }),
} satisfies ActionsModule;

// Pure helpers exported for reproducible diagnosis tests.
export const __test = { decide, staleLimitSec, completedCloses, exposures, exitInWindow, settleWindowMs, historyExportRecord, serializeHistoryCsv, serializeHistoryJson, HISTORY_EXPORT_COLUMNS };
