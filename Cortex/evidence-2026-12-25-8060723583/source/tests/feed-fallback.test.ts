import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const { mergeSparkRow, mergeHostResults, coverageCounts, FEED_HOSTS } = __test;
const [Q1, Q2] = FEED_HOSTS as unknown as [string, string];

const row = (over: Record<string, unknown> = {}) => ({
  pair: "EURUSD", price: 1.085, feedTs: 1_000_000, closes: [1.08, 1.085],
  error: null, sourceHost: Q1, ...over,
}) as never;

describe("dual-host feed fallback (2026-12-25)", () => {
  test("both Yahoo hosts are configured", () => {
    expect(FEED_HOSTS).toEqual(["query1.finance.yahoo.com", "query2.finance.yahoo.com"]);
  });

  test("fresher feedTs wins, whichever host it came from", () => {
    const staleQ1 = row({ feedTs: 1_000_000, sourceHost: Q1, price: 1.08 });
    const freshQ2 = row({ feedTs: 1_060_000, sourceHost: Q2, price: 1.09 });
    expect(mergeSparkRow(staleQ1, freshQ2).sourceHost).toBe(Q2);
    expect(mergeSparkRow(freshQ2, staleQ1).sourceHost).toBe(Q2);
    expect(mergeSparkRow(freshQ2, staleQ1).price).toBe(1.09);
  });

  test("tie on feedTs breaks toward more completed closes", () => {
    const few = row({ closes: [1.08], sourceHost: Q1 });
    const many = row({ closes: [1.07, 1.08, 1.085], sourceHost: Q2 });
    expect(mergeSparkRow(few, many).sourceHost).toBe(Q2);
    expect(mergeSparkRow(many, few).sourceHost).toBe(Q2);
  });

  test("usable row always beats an error row", () => {
    const err = row({ price: null, closes: [], error: "DATA UNAVAILABLE: no series", sourceHost: Q1 });
    const ok = row({ sourceHost: Q2 });
    expect(mergeSparkRow(err, ok).error).toBeNull();
    expect(mergeSparkRow(ok, err).sourceHost).toBe(Q2);
  });

  test("one host failing falls back to the other host's rows", () => {
    const out = mergeHostResults(["EURUSD", "GBPUSD"], [
      { host: Q1, error: "Feed HTTP 503" },
      { host: Q2, rows: [row({ sourceHost: Q2 }), row({ pair: "GBPUSD", sourceHost: Q2 })] },
    ]);
    expect(out).toHaveLength(2);
    expect(out.every((r: { error: string | null }) => r.error === null)).toBe(true);
    expect(out.every((r: { sourceHost: string | null }) => r.sourceHost === Q2)).toBe(true);
  });

  test("both hosts failing is DATA UNAVAILABLE naming both, no fabricated price", () => {
    const out = mergeHostResults(["EURUSD"], [
      { host: Q1, error: "Feed HTTP 503" },
      { host: Q2, error: "timeout" },
    ]);
    expect(out[0]?.price).toBeNull();
    expect(out[0]?.closes).toEqual([]);
    expect(out[0]?.sourceHost).toBeNull();
    expect(out[0]?.error).toContain("DATA UNAVAILABLE");
    expect(out[0]?.error).toContain(Q1);
    expect(out[0]?.error).toContain(Q2);
  });

  test("per-pair no-series on one host still serves the other host", () => {
    const out = mergeHostResults(["EURUSD"], [
      { host: Q1, rows: [row({ price: null, closes: [], error: `DATA UNAVAILABLE: ${Q1} returned no series`, sourceHost: Q1 })] },
      { host: Q2, rows: [row({ sourceHost: Q2 })] },
    ]);
    expect(out[0]?.error).toBeNull();
    expect(out[0]?.sourceHost).toBe(Q2);
  });

  test("coverage counts winning host per pair and reconciles", () => {
    const now = 2_000_000;
    const c = coverageCounts([
      { signal: "UP", feedTs: now - 5_000, error: null, sourceHost: Q1 },
      { signal: "DOWN", feedTs: now - 5_000, error: null, sourceHost: Q2 },
      { signal: "WAIT", feedTs: now - 500_000, error: null, sourceHost: Q2 },
      { signal: "WAIT", feedTs: null, error: "DATA UNAVAILABLE", sourceHost: null },
    ], now, 5);
    expect(c.sourceQuery1).toBe(1);
    expect(c.sourceQuery2).toBe(2);
    expect(c.sourceUnknown).toBe(1);
    expect(c.sourceQuery1 + c.sourceQuery2 + c.sourceUnknown).toBe(c.total);
    expect(c.fresh + c.stale + c.unavailable).toBe(c.total);
    expect(c.stale).toBe(1); // stale still counted stale -> WAIT, host merge never freshens age
  });
});
