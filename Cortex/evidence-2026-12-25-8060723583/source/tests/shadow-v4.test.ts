import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const { shadowV4Decision, settleDecision, exitInWindow, wilsonStats, expectancy80, serializeShadowV4Csv } = __test;

// Steady uptrend with pullbacks: +2bp, +1bp, -2bp repeating (live market).
function strongUpCloses(n = 200, start = 1.1): number[] {
  const steps = [0.0002, 0.0001, -0.0002];
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (steps[i % 3] ?? 0)));
  return closes;
}
// Exact-flat market: the draw-prone case v4 must reject.
function exactFlatCloses(n = 200, start = 1.1): number[] {
  return Array.from({ length: n }, () => start);
}
// Near-flat: 0.5bp alternating (below the 0.8bp/bar volatility floor).
function nearFlatCloses(n = 200, start = 1.1): number[] {
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (i % 2 ? 0.00005 : -0.00005)));
  return closes;
}

const base = {
  pair: "EURUSD", category: "Major", horizon: 5, feedAgeSec: 5,
  v3Signal: "DOWN" as const, score: 3, closes: strongUpCloses(),
};

describe("SHADOW v4 quality gates (separate from frozen v3 and shadow-strong)", () => {
  test("live Major trend-up event qualifies, direction stays the v3 fade", () => {
    const d = shadowV4Decision(base);
    console.log("v4 metrics", d.metrics, "failed", d.failed);
    expect(d.qualifies).toBe(true);
    expect(d.trendSignal).toBe("UP");
  });

  test("Exotic pairs are allowed in v4 (category showed no difference) with fresh feed", () => {
    expect(shadowV4Decision({ ...base, pair: "USDTRY", category: "Exotic" }).qualifies).toBe(true);
    expect(shadowV4Decision({ ...base, pair: "EURGBP", category: "Minor" }).qualifies).toBe(true);
  });

  test("feed older than 10s is excluded (no chasing the confounded stale bucket)", () => {
    expect(shadowV4Decision({ ...base, feedAgeSec: 10 }).qualifies).toBe(true);
    const d = shadowV4Decision({ ...base, feedAgeSec: 10.1 });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("> 10s");
    expect(shadowV4Decision({ ...base, feedAgeSec: null }).qualifies).toBe(false);
  });

  test("only the 5m horizon is tracked", () => {
    expect(shadowV4Decision({ ...base, horizon: 1 }).qualifies).toBe(false);
    expect(shadowV4Decision({ ...base, horizon: 15 }).qualifies).toBe(false);
  });

  test("exact-flat market is rejected as draw-prone", () => {
    const d = shadowV4Decision({ ...base, closes: exactFlatCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("flat");
  });

  test("near-flat low-volatility market fails the 0.8bp/bar floor", () => {
    const d = shadowV4Decision({ ...base, closes: nearFlatCloses() });
    expect(d.qualifies).toBe(false);
    expect(d.failed.length).toBeGreaterThan(0);
  });

  test("no v3 signal or weaker score never qualifies", () => {
    expect(shadowV4Decision({ ...base, v3Signal: "WAIT" }).qualifies).toBe(false);
    expect(shadowV4Decision({ ...base, score: 2 }).qualifies).toBe(false);
    expect(shadowV4Decision({ ...base, score: null }).qualifies).toBe(false);
  });

  test("v4 CSV export serializes rows with header", () => {
    const csv = serializeShadowV4Csv([]);
    expect(csv.split("\n")[0]).toContain("id,pair,category");
  });
});

describe("settlement integrity: idempotent, restart-safe, no retroactive relabel", () => {
  const evalTs = 1_700_000_000_000;
  test("in-window exit settles; window is [eval-30s, eval+90s] at 5m", () => {
    expect(exitInWindow(evalTs, evalTs, 5)).toBe(true);
    expect(exitInWindow(evalTs - 30_000, evalTs, 5)).toBe(true);
    expect(exitInWindow(evalTs + 90_000, evalTs, 5)).toBe(true);
    expect(settleDecision("PENDING", evalTs + 60_000, evalTs, 5, evalTs + 60_000)).toBe("SETTLE");
  });
  test("late exit never labels win/loss: becomes UNRESOLVED after window", () => {
    expect(exitInWindow(evalTs + 110_600, evalTs, 5)).toBe(false);
    expect(settleDecision("PENDING", evalTs + 120_000, evalTs, 5, evalTs + 120_000)).toBe("UNRESOLVED");
    expect(settleDecision("PENDING", null, evalTs, 5, evalTs + 3_600_000)).toBe("UNRESOLVED");
  });
  test("already-settled rows are never touched again (idempotent)", () => {
    for (const st of ["WIN", "LOSS", "DRAW", "UNRESOLVED"]) {
      expect(settleDecision(st, evalTs, evalTs, 5, evalTs + 60_000)).toBe("SKIP");
      expect(settleDecision(st, evalTs + 999_000, evalTs, 5, evalTs + 999_000)).toBe("SKIP");
    }
  });
  test("restart/reconnect: same stored row + fresh price gives same decision", () => {
    // No in-memory state: recomputing after a restart is deterministic.
    const a = settleDecision("PENDING", evalTs + 45_000, evalTs, 5, evalTs + 50_000);
    const b = settleDecision("PENDING", evalTs + 45_000, evalTs, 5, evalTs + 50_000);
    expect(a).toBe(b);
    expect(settleDecision("PENDING", evalTs, evalTs, 5, evalTs - 60_000)).toBe("WAIT");
  });
});

describe("segment statistics reproducibility (DATA-ANALYSIS snapshot)", () => {
  test("v3 headline: 64W/67L = 48.9% Wilson CI 40.5-57.3", () => {
    expect(wilsonStats(64, 67)).toEqual({ winRate: 48.9, ciLow: 40.5, ciHigh: 57.3 });
  });
  test("shadow-strong headline: 12W/18L = 40.0% Wilson CI 24.6-57.7", () => {
    expect(wilsonStats(12, 18)).toEqual({ winRate: 40.0, ciLow: 24.6, ciHigh: 57.7 });
  });
  test("expectancy at 80% payout is negative for both; breakeven is 55.6%", () => {
    expect(expectancy80(64, 67, 18)).toBe(-0.106);
    expect(expectancy80(12, 18, 4)).toBe(-0.247);
    expect(expectancy80(0, 0, 0)).toBeNull();
  });
});
