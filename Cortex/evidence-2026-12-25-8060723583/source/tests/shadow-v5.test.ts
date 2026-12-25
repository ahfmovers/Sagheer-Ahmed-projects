import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const {
  shadowV5Decision, selectShadowV5Candidates, sessionLabelDubai,
  isShadowV5CountingOpen, settleDecision, exitInWindow,
  wilsonStats, expectancy80, serializeShadowV5Csv, serializeShadowV5Json,
  SHADOW_V5_PREREGISTERED_AT, SHADOW_V5_TARGET_DECIDED,
} = __test;

// Calm steady uptrend with pullbacks: +2bp, +1bp, -2bp repeating.
// avgMove ~1.67bp/bar, inside the v5 calm band 0.6-2.5.
function calmUpCloses(n = 200, start = 1.1): number[] {
  const steps = [0.0002, 0.0001, -0.0002];
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (steps[i % 3] ?? 0)));
  return closes;
}
// Volatile uptrend: +8bp, +4bp, -8bp repeating. avgMove ~6.7bp/bar,
// far above the calm-band cap — v5 must reject it outright.
function volatileUpCloses(n = 200, start = 1.1): number[] {
  const steps = [0.0008, 0.0004, -0.0008];
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (steps[i % 3] ?? 0)));
  return closes;
}
function exactFlatCloses(n = 200, start = 1.1): number[] {
  return Array.from({ length: n }, () => start);
}

const base = {
  pair: "EURUSD", category: "Major", horizon: 5, feedAgeSec: 5,
  v3Signal: "DOWN" as const, score: 3, closes: calmUpCloses(),
};

describe("SHADOW v5 calm-selection gates (separate from frozen v3/shadow/v4)", () => {
  test("calm Major trend-up event qualifies, direction stays the v3 fade", () => {
    const d = shadowV5Decision(base);
    console.log("v5 metrics", d.metrics, "failed", d.failed);
    expect(d.qualifies).toBe(true);
    expect(d.trendSignal).toBe("UP");
    expect(d.metrics?.avgMoveBps).toBeGreaterThanOrEqual(0.6);
    expect(d.metrics?.avgMoveBps).toBeLessThanOrEqual(2.5);
  });

  test("Minor allowed, Exotic excluded (major/minor preference)", () => {
    expect(shadowV5Decision({ ...base, pair: "EURGBP", category: "Minor" }).qualifies).toBe(true);
    const d = shadowV5Decision({ ...base, pair: "USDTRY", category: "Exotic" });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("Major/Minor only");
  });

  test("volatile market above the calm band is rejected, not preferred", () => {
    const d = shadowV5Decision({ ...base, closes: volatileUpCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("calm band");
  });

  test("exact-flat market is rejected as draw-prone (anti-draw gate)", () => {
    const d = shadowV5Decision({ ...base, closes: exactFlatCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("flat");
  });

  test("fresh feed required: >10s or unknown excluded", () => {
    expect(shadowV5Decision({ ...base, feedAgeSec: 10 }).qualifies).toBe(true);
    expect(shadowV5Decision({ ...base, feedAgeSec: 10.1 }).qualifies).toBe(false);
    expect(shadowV5Decision({ ...base, feedAgeSec: null }).qualifies).toBe(false);
  });

  test("only 5m, only score +-3 v3 events", () => {
    expect(shadowV5Decision({ ...base, horizon: 1 }).qualifies).toBe(false);
    expect(shadowV5Decision({ ...base, horizon: 15 }).qualifies).toBe(false);
    expect(shadowV5Decision({ ...base, v3Signal: "WAIT" }).qualifies).toBe(false);
    expect(shadowV5Decision({ ...base, score: 2 }).qualifies).toBe(false);
  });
});

describe("v5 candidate ordering: calmest first, never most-volatile-first", () => {
  const cand = (pair: string, avgMoveBps: number, feedTs = 1_000) => ({ pair, avgMoveBps, feedTs });

  test("regression: most volatile pair does NOT win a shared-currency slot", () => {
    // All three share USD. Volatile-first (v4-style descending) ordering
    // would pick EURUSD (2.4bp); v5 must pick the calmest, GBPUSD (0.7bp).
    const selected = selectShadowV5Candidates(
      [cand("EURUSD", 2.4), cand("USDJPY", 1.2), cand("GBPUSD", 0.7)],
      new Set<string>(),
    );
    expect(selected.map((c) => c.pair)).toEqual(["GBPUSD"]);
  });

  test("disjoint candidates are selected in ascending avgMove order", () => {
    const selected = selectShadowV5Candidates(
      [cand("EURUSD", 2.4), cand("GBPJPY", 0.9), cand("AUDCAD", 1.5)],
      new Set<string>(),
    );
    expect(selected.map((c) => c.pair)).toEqual(["GBPJPY", "AUDCAD", "EURUSD"]);
    const moves = selected.map((c) => c.avgMoveBps);
    expect(moves).toEqual([...moves].sort((a, b) => a - b));
  });

  test("currency cooldown exposures block either-direction reuse", () => {
    // EUR already used inside the 15m cooldown window: EURUSD and EURGBP
    // are blocked even though EURGBP is calmest; GBPJPY still qualifies.
    const selected = selectShadowV5Candidates(
      [cand("EURGBP", 0.6), cand("EURUSD", 0.8), cand("GBPJPY", 1.1)],
      new Set(["EUR"]),
    );
    expect(selected.map((c) => c.pair)).toEqual(["GBPJPY"]);
  });

  test("ties break toward fresher feed, then pair name (deterministic)", () => {
    const selected = selectShadowV5Candidates(
      [cand("EURUSD", 1.0, 1_000), cand("GBPJPY", 1.0, 2_000), cand("AUDCAD", 1.0, 2_000)],
      new Set<string>(),
    );
    expect(selected.map((c) => c.pair)).toEqual(["AUDCAD", "GBPJPY", "EURUSD"]);
  });
});

describe("v5 preregistration, session recording, judgement target", () => {
  test("preregistration timestamp is fixed and counting opens only at/after it", () => {
    expect(new Date(SHADOW_V5_PREREGISTERED_AT).toISOString()).toBe("2026-12-24T16:04:00.000Z");
    expect(isShadowV5CountingOpen(SHADOW_V5_PREREGISTERED_AT - 1)).toBe(false);
    expect(isShadowV5CountingOpen(SHADOW_V5_PREREGISTERED_AT)).toBe(true);
    expect(SHADOW_V5_TARGET_DECIDED).toBe(100);
  });

  test("session labels use Dubai boundaries", () => {
    const dubai = (h: number) => Date.UTC(2026, 11, 24, h - 4, 0, 0); // Dubai hour h
    expect(sessionLabelDubai(dubai(8))).toBe("Asia (04-12 Dubai)");
    expect(sessionLabelDubai(dubai(12))).toBe("Europe (12-17 Dubai)");
    expect(sessionLabelDubai(dubai(17))).toBe("US overlap (17-24 Dubai)");
    expect(sessionLabelDubai(dubai(23))).toBe("US overlap (17-24 Dubai)");
    expect(sessionLabelDubai(dubai(2))).toBe("Late (00-04 Dubai)");
  });

  test("exports carry session + preregistration and reconcile shape", () => {
    const csv = serializeShadowV5Csv([]);
    const header = csv.split("\n")[0] ?? "";
    expect(header).toContain("id,pair,category");
    expect(header).toContain("session");
    expect(header).toContain("preregistered_at");
    const json = JSON.parse(serializeShadowV5Json([], SHADOW_V5_PREREGISTERED_AT));
    expect(json.preregistered_at).toBe("2026-12-24T16:04:00.000Z");
    expect(json.target_independent_non_draw).toBe(100);
    expect(json.approved).toBe(false);
    expect(json.row_count).toBe(0);
    expect(json.hypothesis).toContain("NOT APPROVED");
  });
});

describe("v5 settlement: idempotent, in-window only, no retroactive relabel", () => {
  const evalTs = 1_700_000_000_000;
  test("in-window exit settles; late exit becomes UNRESOLVED", () => {
    expect(exitInWindow(evalTs + 90_000, evalTs, 5)).toBe(true);
    expect(settleDecision("PENDING", evalTs + 60_000, evalTs, 5, evalTs + 60_000)).toBe("SETTLE");
    expect(settleDecision("PENDING", evalTs + 120_000, evalTs, 5, evalTs + 120_000)).toBe("UNRESOLVED");
    expect(settleDecision("PENDING", null, evalTs, 5, evalTs + 3_600_000)).toBe("UNRESOLVED");
  });
  test("settled v5 rows are never touched again (idempotent across restarts)", () => {
    for (const st of ["WIN", "LOSS", "DRAW", "UNRESOLVED"]) {
      expect(settleDecision(st, evalTs, evalTs, 5, evalTs + 60_000)).toBe("SKIP");
      expect(settleDecision(st, evalTs + 999_000, evalTs, 5, evalTs + 999_000)).toBe("SKIP");
    }
    const a = settleDecision("PENDING", evalTs + 45_000, evalTs, 5, evalTs + 50_000);
    const b = settleDecision("PENDING", evalTs + 45_000, evalTs, 5, evalTs + 50_000);
    expect(a).toBe(b);
  });
  test("Wilson CI + payout expectancy used for v5 judgement", () => {
    expect(wilsonStats(50, 50)).toEqual({ winRate: 50, ciLow: 40.4, ciHigh: 59.6 });
    expect(expectancy80(56, 44, 0)).toBe(0.008); // just above 55.6% breakeven
    expect(expectancy80(50, 50, 0)).toBe(-0.1);
  });
});

describe("manager follow-up: coverage counts, settlement delay, export bundle", () => {
  const { coverageCounts, isSettlementDueSoon, serializeAllTrackersBundle } = __test;
  const now = 1_700_000_000_000;
  test("coverage buckets are mutually exclusive and reconcile to total", () => {
    const c = coverageCounts([
      { signal: "UP", feedTs: now - 5_000, error: null },          // fresh UP
      { signal: "DOWN", feedTs: now - 120_000, error: null },      // stale -> WAIT
      { signal: "UP", feedTs: now - 120_000, error: "DATA UNAVAILABLE" }, // unavailable, not stale
      { signal: "WAIT", feedTs: null, error: null },               // unavailable
      { signal: "WAIT", feedTs: now - 5_000, error: null },        // fresh WAIT
    ], now, 5);
    expect(c).toMatchObject({ total: 5, fresh: 2, stale: 1, unavailable: 2, up: 1, down: 0, wait: 4 });
    expect(c.fresh + c.stale + c.unavailable).toBe(c.total);
    expect(c.up + c.down + c.wait).toBe(c.total);
  });
  test("due settlement forces fresh scan; future pending does not", () => {
    expect(isSettlementDueSoon([now - 1_000], now)).toBe(true);
    expect(isSettlementDueSoon([now + 10_000], now)).toBe(true);
    expect(isSettlementDueSoon([now + 60_000], now)).toBe(false);
    expect(isSettlementDueSoon([], now)).toBe(false);
  });
  test("one-file bundle keeps trackers as separate counted sections", () => {
    const bundle = JSON.parse(serializeAllTrackersBundle([
      { name: "v3_signal_history", strategy: "v3", rows: [{ id: 1 }, { id: 2 }] },
      { name: "shadow_v5", strategy: "shadow-v5-calm-2026-12-24", rows: [] },
    ], now));
    expect(bundle.total_rows).toBe(2);
    expect(bundle.trackers.v3_signal_history.row_count).toBe(2);
    expect(bundle.trackers.shadow_v5.row_count).toBe(0);
    expect(bundle.approved).toBe(false);
  });
});
