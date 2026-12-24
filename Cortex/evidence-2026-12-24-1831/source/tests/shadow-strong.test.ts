import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const { shadowDecision } = __test;

// Steady uptrend with pullbacks: +2bp, +1bp, -2bp repeating.
// RSI ~60, momentum and EMA separation clearly positive.
function strongUpCloses(n = 200, start = 1.1): number[] {
  const steps = [0.0002, 0.0001, -0.0002];
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (steps[i % 3] ?? 0)));
  return closes;
}
function flatCloses(n = 200, start = 1.1): number[] {
  const closes = [start];
  for (let i = 1; i < n; i++) closes.push((closes[i - 1] ?? start) * (1 + (i % 2 ? 0.00005 : -0.00005)));
  return closes;
}

const base = {
  pair: "EURUSD", category: "Major", horizon: 5, feedAgeSec: 5,
  v3Signal: "DOWN" as const, score: 3, closes: strongUpCloses(),
};

describe("SHADOW strong-signal gates (separate from frozen v3)", () => {
  test("strong Major trend-up event qualifies, direction stays the v3 fade", () => {
    const d = shadowDecision(base);
    console.log("strong metrics", d.metrics, "failed", d.failed);
    expect(d.qualifies).toBe(true);
    expect(d.trendSignal).toBe("UP");
  });

  test("exotic pairs are excluded even when strong", () => {
    const d = shadowDecision({ ...base, pair: "USDTRY", category: "Exotic" });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("Major/Minor only");
  });

  test("feed older than 15s is excluded", () => {
    expect(shadowDecision({ ...base, feedAgeSec: 15 }).qualifies).toBe(true);
    const d = shadowDecision({ ...base, feedAgeSec: 15.1 });
    expect(d.qualifies).toBe(false);
    expect(d.failed.join(" ")).toContain("> 15s");
  });

  test("only the 5m horizon is tracked", () => {
    expect(shadowDecision({ ...base, horizon: 1 }).qualifies).toBe(false);
    expect(shadowDecision({ ...base, horizon: 15 }).qualifies).toBe(false);
  });

  test("weak/flat market fails stronger confluence", () => {
    const d = shadowDecision({ ...base, closes: flatCloses() });
    console.log("flat failed", d.failed, d.metrics);
    expect(d.qualifies).toBe(false);
    expect(d.failed.length).toBeGreaterThan(0);
  });

  test("no v3 signal or weaker score never qualifies", () => {
    expect(shadowDecision({ ...base, v3Signal: "WAIT" }).qualifies).toBe(false);
    expect(shadowDecision({ ...base, score: 2 }).qualifies).toBe(false);
  });

  test("Minor pairs are allowed", () => {
    expect(shadowDecision({ ...base, pair: "EURGBP", category: "Minor" }).qualifies).toBe(true);
  });
});
