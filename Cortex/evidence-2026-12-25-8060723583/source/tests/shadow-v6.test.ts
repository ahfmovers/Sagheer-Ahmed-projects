import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const {
  shadowV6Decision, selectShadowV6Candidates, sessionLabelDubai,
  isShadowV6CountingOpen, settleDecision, exitInWindow,
  wilsonStats, expectancy80, serializeShadowV6Csv, serializeShadowV6Json,
  serializeAllTrackersBundle,
  SHADOW_V6_PREREGISTERED_AT, SHADOW_V6_TARGET_DECIDED,
} = __test;

// Uptrend extension with turn confirmation: calm drift (+2/+1/-2bp), then a
// final push (+3/+3/+2bp) and a last completed candle turning down (-1bp).
// Extension and 5-bar momentum remain with the trend; the turn has begun.
function turnUpCloses(): number[] {
  const steps = [0.0002, 0.0001, -0.0002];
  const closes = [1.1];
  for (let i = 1; i < 195; i++) closes.push((closes[i - 1] ?? 1.1) * (1 + (steps[i % 3] ?? 0)));
  for (const t of [0.0003, 0.0003, 0.0002, -0.0001])
    closes.push((closes[closes.length - 1] ?? 1.1) * (1 + t));
  return closes;
}
// Same extension but the last candle is still accelerating with the trend
// (+3bp): the frozen trackers fade this; v6 must refuse (no turn yet).
function acceleratingUpCloses(): number[] {
  const closes = turnUpCloses().slice(0, -1);
  closes.push((closes[closes.length - 1] ?? 1.1) * 1.0003);
  return closes;
}
// Turn already spent: last candle crashed -10bp against the trend.
function spentTurnCloses(): number[] {
  const closes = turnUpCloses().slice(0, -1);
  closes.push((closes[closes.length - 1] ?? 1.1) * 0.999);
  return closes;
}
function exactFlatCloses(n = 200, start = 1.1): number[] {
  return Array.from({ length: n }, () => start);
}

const base = {
  pair: "EURUSD", category: "Major", horizon: 5, feedAgeSec: 5,
  v3Signal: "DOWN" as const, score: 3, closes: turnUpCloses(),
};

describe("SHADOW v6 turn-confirmation gates (separate from frozen v3/shadow/v4/v5)", () => {
  test("turn-confirmed Major trend-up event qualifies, direction stays the v3 fade", () => {
    const d = shadowV6Decision(base);
    console.log("v6 metrics", d.metrics, "failed", d.failed);
    expect(d.qualifies).toBe(true);
    expect(d.trendSignal).toBe("UP");
    expect(d.metrics?.turnBps).toBeGreaterThanOrEqual(0.2);
    expect(d.metrics?.turnBps).toBeLessThanOrEqual(6);
    expect(d.metrics?.momentum5Bps).toBeGreaterThanOrEqual(0.8);
  });

  test("still-accelerating trend is refused: no turn yet", () => {
    const d = shadowV6Decision({ ...base, closes: acceleratingUpCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("no turn yet");
  });

  test("turn already spent (>6bp against trend) is refused", () => {
    const d = shadowV6Decision({ ...base, closes: spentTurnCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("turn already spent");
  });

  test("all categories allowed (no category cherry-pick), unknown rejected", () => {
    expect(shadowV6Decision({ ...base, pair: "EURGBP", category: "Minor" }).qualifies).toBe(true);
    expect(shadowV6Decision({ ...base, pair: "USDTRY", category: "Exotic" }).qualifies).toBe(true);
    expect(shadowV6Decision({ ...base, category: "Unknown" }).qualifies).toBe(false);
  });

  test("exact-flat market is rejected as draw-prone (anti-draw gate)", () => {
    const d = shadowV6Decision({ ...base, closes: exactFlatCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("flat");
  });

  test("fresh feed required: >10s or unknown excluded", () => {
    expect(shadowV6Decision({ ...base, feedAgeSec: 10 }).qualifies).toBe(true);
    expect(shadowV6Decision({ ...base, feedAgeSec: 10.1 }).qualifies).toBe(false);
    expect(shadowV6Decision({ ...base, feedAgeSec: null }).qualifies).toBe(false);
  });

  test("only 5m, only score +-3 v3 events", () => {
    expect(shadowV6Decision({ ...base, horizon: 1 }).qualifies).toBe(false);
    expect(shadowV6Decision({ ...base, horizon: 15 }).qualifies).toBe(false);
    expect(shadowV6Decision({ ...base, v3Signal: "WAIT" }).qualifies).toBe(false);
    expect(shadowV6Decision({ ...base, score: 2 }).qualifies).toBe(false);
    expect(shadowV6Decision({ ...base, score: -3 }).qualifies).toBe(true); // score sign is trend sign; gate is |score|=3
  });
});

describe("v6 candidate ordering: freshest feed first, never volatility/momentum ranked", () => {
  const cand = (pair: string, feedTs: number) => ({ pair, feedTs });

  test("freshest feed wins a shared-currency slot", () => {
    const selected = selectShadowV6Candidates(
      [cand("EURUSD", 1_000), cand("USDJPY", 3_000), cand("GBPUSD", 2_000)],
      new Set<string>(),
    );
    expect(selected.map((c) => c.pair)).toEqual(["USDJPY"]);
  });

  test("disjoint candidates selected freshest-first, ties by pair name", () => {
    const selected = selectShadowV6Candidates(
      [cand("EURUSD", 1_000), cand("GBPJPY", 2_000), cand("AUDCAD", 2_000)],
      new Set<string>(),
    );
    expect(selected.map((c) => c.pair)).toEqual(["AUDCAD", "GBPJPY", "EURUSD"]);
  });

  test("currency cooldown exposures block either-direction reuse", () => {
    const selected = selectShadowV6Candidates(
      [cand("EURGBP", 3_000), cand("EURUSD", 2_000), cand("GBPJPY", 1_000)],
      new Set(["EUR"]),
    );
    expect(selected.map((c) => c.pair)).toEqual(["GBPJPY"]);
  });
});

describe("v6 preregistration, session recording, judgement target", () => {
  test("preregistration timestamp is fixed and counting opens only at/after it", () => {
    expect(new Date(SHADOW_V6_PREREGISTERED_AT).toISOString()).toBe("2026-12-24T18:10:00.000Z");
    expect(isShadowV6CountingOpen(SHADOW_V6_PREREGISTERED_AT - 1)).toBe(false);
    expect(isShadowV6CountingOpen(SHADOW_V6_PREREGISTERED_AT)).toBe(true);
    expect(SHADOW_V6_TARGET_DECIDED).toBe(100);
  });

  test("session labels use Dubai boundaries", () => {
    const dubai = (h: number) => Date.UTC(2026, 11, 24, h - 4, 0, 0);
    expect(sessionLabelDubai(dubai(8))).toBe("Asia (04-12 Dubai)");
    expect(sessionLabelDubai(dubai(22))).toBe("US overlap (17-24 Dubai)");
  });

  test("exports carry session + preregistration and reconcile shape", () => {
    const csv = serializeShadowV6Csv([]);
    const header = csv.split("\n")[0] ?? "";
    expect(header).toContain("id,pair,category");
    expect(header).toContain("session");
    expect(header).toContain("preregistered_at");
    const json = JSON.parse(serializeShadowV6Json([], SHADOW_V6_PREREGISTERED_AT));
    expect(json.preregistered_at).toBe("2026-12-24T18:10:00.000Z");
    expect(json.target_independent_non_draw).toBe(100);
    expect(json.approved).toBe(false);
    expect(json.row_count).toBe(0);
    expect(json.hypothesis).toContain("NOT APPROVED");
    expect(json.shadow_v6_signals).toEqual([]);
  });

  test("one-file bundle keeps v6 as its own counted section", () => {
    const bundle = JSON.parse(serializeAllTrackersBundle([
      { name: "shadow_v5", strategy: "shadow-v5-calm-2026-12-24", rows: [{ id: 1 }] },
      { name: "shadow_v6", strategy: "shadow-v6-turn-2026-12-24", rows: [] },
    ], SHADOW_V6_PREREGISTERED_AT));
    expect(bundle.total_rows).toBe(1);
    expect(bundle.trackers.shadow_v6.row_count).toBe(0);
    expect(bundle.trackers.shadow_v5.row_count).toBe(1);
    expect(bundle.approved).toBe(false);
  });
});

describe("v6 settlement: idempotent, in-window only, no retroactive relabel", () => {
  const evalTs = 1_700_000_000_000;
  test("in-window exit settles; late exit becomes UNRESOLVED", () => {
    expect(exitInWindow(evalTs + 90_000, evalTs, 5)).toBe(true);
    expect(settleDecision("PENDING", evalTs + 60_000, evalTs, 5, evalTs + 60_000)).toBe("SETTLE");
    expect(settleDecision("PENDING", evalTs + 120_000, evalTs, 5, evalTs + 120_000)).toBe("UNRESOLVED");
    expect(settleDecision("PENDING", null, evalTs, 5, evalTs + 3_600_000)).toBe("UNRESOLVED");
  });
  test("settled v6 rows are never touched again (idempotent across restarts)", () => {
    for (const st of ["WIN", "LOSS", "DRAW", "UNRESOLVED"]) {
      expect(settleDecision(st, evalTs, evalTs, 5, evalTs + 60_000)).toBe("SKIP");
      expect(settleDecision(st, evalTs + 999_000, evalTs, 5, evalTs + 999_000)).toBe("SKIP");
    }
  });
  test("Wilson CI + payout expectancy used for v6 judgement (shadow-strong 100-settled check)", () => {
    // Owner-reported shadow-strong first 100 settled: 43W/43L/14D = 50.0%.
    expect(wilsonStats(43, 43)).toEqual({ winRate: 50, ciLow: 39.7, ciHigh: 60.3 });
    expect(expectancy80(43, 43, 14)).toBe(-0.086);
    expect(expectancy80(56, 44, 0)).toBe(0.008); // just above 55.6% breakeven
  });
});
