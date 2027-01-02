import { describe, expect, test } from "bun:test";
import {
  feedAgeStats, missedTicks, quotaBudget, scanDedupeKey, shouldRefreshScan,
} from "./feed-scheduler-instrumentation";

describe("QTex feed/scheduler instrumentation (review-only)", () => {
  test("feed age p50/p95 and fresh/stale split", () => {
    const now = 1_000_000;
    const rows = [10, 20, 30, 40, 500].map((age, i) => ({
      pair: `P${i}`, sourceTs: now - age * 1000, receiptTs: now - 1000,
      sourceHost: i % 2 ? "query2.finance.yahoo.com" : "query1.finance.yahoo.com",
    }));
    const s = feedAgeStats(rows, now, 60);
    expect(s.fresh).toBe(4);
    expect(s.stale).toBe(1);
    expect(s.ageP50Sec).toBe(30);
    expect(s.ageP95Sec).toBe(500);
  });

  test("32-minute cache: scheduled service refreshes, anonymous does not", () => {
    const base = { now: 32 * 60_000, cacheFetchedAt: 0, cacheMs: 20_000, force: false, settlementDue: false };
    expect(shouldRefreshScan({ ...base, isOwner: false, isScheduledService: true })).toBe(true);
    expect(shouldRefreshScan({ ...base, isOwner: true, isScheduledService: false })).toBe(true);
    expect(shouldRefreshScan({ ...base, isOwner: false, isScheduledService: false })).toBe(false);
  });

  test("fresh cache does not refresh without force/settlement", () => {
    expect(shouldRefreshScan({
      now: 10_000, cacheFetchedAt: 0, cacheMs: 20_000,
      isOwner: true, isScheduledService: true, force: false, settlementDue: false,
    })).toBe(false);
  });

  test("dedupe key collapses overlapping runs in same minute", () => {
    expect(scanDedupeKey(5, 61_000)).toBe(scanDedupeKey(5, 119_000));
    expect(scanDedupeKey(5, 61_000)).not.toBe(scanDedupeKey(5, 121_000));
  });

  test("missed ticks counted, not hidden", () => {
    expect(missedTicks(0, 10 * 60_000, 60_000)).toBe(9);
    expect(missedTicks(0, 30_000, 60_000)).toBe(0);
  });

  test("minute agent poll cannot fit 200/day cap", () => {
    const q = quotaBudget([{ id: "a", runsPerDay: 96 }, { id: "b", runsPerDay: 24 }], 200);
    expect(q.scheduledPerDay).toBe(120);
    expect(q.headroomPerDay).toBe(80);
    expect(q.minuteAgentPollFits).toBe(false);
    expect(q.topConsumers[0]?.id).toBe("a");
  });
});
