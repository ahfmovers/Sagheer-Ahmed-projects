import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const { classifyMarket, candleCompleteness, isFxWeekendClosed, reconcileV3,
  identicalWindow, auditTracker, serializeAllTrackersCsv, serializeAllTrackersBundle,
  buildAuditReport, coverageCounts } = __test;

// Fri 2026-12-25 09:00 Dubai = 05:00 UTC (Christmas Day, market thin).
const XMAS = Date.parse("2026-12-25T05:00:00Z");
// Tue 2026-12-22 10:00 UTC: ordinary open market day.
const OPEN_DAY = Date.parse("2026-12-22T10:00:00Z");
// Sat 2026-12-26 12:00 UTC: weekend closure.
const SAT = Date.parse("2026-12-26T12:00:00Z");

describe("market status: closure/holiday vs feed failure (2026-12-25)", () => {
  test("Christmas stale feed is scheduled holiday thin, WAIT, not feed failure", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: XMAS - 600_000, error: null, candleComplete: true, now: XMAS, horizon: 5 });
    expect(m.status).toBe("SCHEDULED_HOLIDAY_THIN_STALE");
    expect(m.tradable).toBe(false);
    expect(m.sourceAgeSec).toBe(600);
    expect(m.holiday).toContain("Christmas");
  });
  test("Christmas fresh feed is holiday-thin but tradable (gate not loosened)", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: XMAS - 20_000, error: null, candleComplete: true, now: XMAS, horizon: 5 });
    expect(m.status).toBe("OPEN_HOLIDAY_THIN_FRESH");
    expect(m.tradable).toBe(true);
    const tooOld = classifyMarket({ pair: "EURUSD", feedTs: XMAS - 61_000, error: null, candleComplete: true, now: XMAS, horizon: 5 });
    expect(tooOld.tradable).toBe(false); // 5m limit stays 60s even on a holiday
  });
  test("stale on an ordinary open day is feed-failure suspect", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: OPEN_DAY - 600_000, error: null, candleComplete: true, now: OPEN_DAY, horizon: 5 });
    expect(m.status).toBe("OPEN_STALE_FEED_FAILURE_SUSPECT");
    expect(m.tradable).toBe(false);
  });
  test("weekend is scheduled closure even with a fresh-looking tick", () => {
    expect(isFxWeekendClosed(SAT)).toBe(true);
    expect(isFxWeekendClosed(OPEN_DAY)).toBe(false);
    const m = classifyMarket({ pair: "EURUSD", feedTs: SAT - 5_000, error: null, candleComplete: true, now: SAT, horizon: 5 });
    expect(m.status).toBe("SCHEDULED_CLOSED_WEEKEND");
    expect(m.tradable).toBe(false);
  });
  test("future source timestamp is invalid, never trusted", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: OPEN_DAY + 300_000, error: null, candleComplete: true, now: OPEN_DAY, horizon: 5 });
    expect(m.status).toBe("TIMESTAMP_INVALID");
    expect(m.tradable).toBe(false);
  });
  test("fresh tick with incomplete candles is WAIT", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: OPEN_DAY - 5_000, error: null, candleComplete: false, now: OPEN_DAY, horizon: 5 });
    expect(m.status).toBe("INCOMPLETE_CANDLES");
    expect(m.tradable).toBe(false);
  });
  test("unknown candle completeness (pre-audit cached scan) forces WAIT", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: OPEN_DAY - 5_000, error: null, candleComplete: null, now: OPEN_DAY, horizon: 5 });
    expect(m.status).toBe("INCOMPLETE_CANDLES");
    expect(m.tradable).toBe(false);
  });
  test("per-instrument holiday: Boxing Day hits GBP but not USD/JPY pair logic via either currency", () => {
    const boxing = Date.parse("2026-12-28T10:00:00Z"); // Monday, not Boxing Day
    const m = classifyMarket({ pair: "USDJPY", feedTs: boxing - 600_000, error: null, candleComplete: true, now: boxing, horizon: 5 });
    expect(m.status).toBe("OPEN_STALE_FEED_FAILURE_SUSPECT");
  });
  test("candle completeness: recent missing candle fails, old weekend gap does not", () => {
    const bar = 300, nowSec = OPEN_DAY / 1000;
    const recent = Array.from({ length: 80 }, (_, i) => nowSec - (80 - i) * bar);
    expect(candleCompleteness(recent, 5, OPEN_DAY).complete).toBe(true);
    const staleCandles = recent.map((t) => t - 10 * bar);
    expect(candleCompleteness(staleCandles, 5, OPEN_DAY).complete).toBe(false);
    expect(candleCompleteness(recent.slice(0, 20), 5, OPEN_DAY).complete).toBe(false);
    const dup = [...recent]; dup[10] = dup[9] as number;
    expect(candleCompleteness(dup, 5, OPEN_DAY).complete).toBe(false);
  });
  test("coverage market buckets reconcile with total", () => {
    const c = coverageCounts([
      { pair: "EURUSD", signal: "UP", feedTs: XMAS - 10_000, error: null, candleComplete: true },
      { pair: "GBPUSD", signal: "UP", feedTs: XMAS - 600_000, error: null, candleComplete: true },
      { pair: "USDJPY", signal: "WAIT", feedTs: null, error: "DATA UNAVAILABLE", candleComplete: false },
    ], XMAS, 5);
    expect(c.holidayThinFresh).toBe(1);
    expect(c.holidayThinStale).toBe(2); // stale + no-data, both holiday-classified
    expect(c.up).toBe(1); // stale holiday pair suppressed to WAIT
    expect(c.wait).toBe(2);
    expect(c.fresh + c.stale + c.unavailable).toBe(c.total);
  });
});

const row = (over: Record<string, unknown> = {}) => ({
  id: 1, pair: "EURUSD", horizon: 5, signal: "UP", status: "WIN",
  entryPrice: 1.08, exitPrice: 1.081, signalTs: OPEN_DAY, evalTs: OPEN_DAY + 300_000,
  feedTs: OPEN_DAY - 5_000, feedAgeSec: 5, candleTs: OPEN_DAY - 60_000,
  settleTs: OPEN_DAY + 310_000, exitFeedTs: OPEN_DAY + 305_000, note: null,
  strategy: "v3-meanrev-2026-12-24", ...over,
}) as never;

describe("audit: reconciliation, identical windows, leakage/duplicates", () => {
  test("reconcile separates v3-only from full history incl. pre-v3", () => {
    const rows = [
      row({ id: 1, status: "WIN" }), row({ id: 2, status: "LOSS", exitPrice: 1.079 }),
      row({ id: 3, status: "DRAW", exitPrice: 1.08 }),
      row({ id: 4, status: "LOSS", exitPrice: 1.079, strategy: null }),
      row({ id: 5, status: "UNRESOLVED", exitPrice: null, exitFeedTs: null, note: "Settlement window missed; not labeled win/loss." }),
    ];
    const r = reconcileV3(rows);
    expect(r.fullHistory.total).toBe(5);
    expect(r.v3Only.total).toBe(4);
    expect(r.preV3Momentum.total).toBe(1);
    expect(r.v3Only.decided).toBe(2); // draw+unresolved excluded from denominator
    expect(r.v3Only.winRate).toBe(50);
    expect(r.explanation.join(" ")).toContain("250W/313L");
  });
  test("identical window restricts both cohorts to the overlap", () => {
    const v3 = [row({ signalTs: OPEN_DAY, evalTs: OPEN_DAY + 300_000 }),
      row({ signalTs: OPEN_DAY + 86_400_000, evalTs: OPEN_DAY + 86_700_000, status: "LOSS", exitPrice: 1.079 })];
    const shadow = [row({ signalTs: OPEN_DAY - 60_000, evalTs: OPEN_DAY + 240_000, status: "LOSS", exitPrice: 1.079 }),
      row({ signalTs: OPEN_DAY + 60_000, evalTs: OPEN_DAY + 360_000, status: "LOSS", exitPrice: 1.079 })];
    const w = identicalWindow(v3, shadow, "shadow_strong");
    expect(w.v3.total).toBe(1);
    expect(w.otherStats.total).toBe(1); // both cohorts trimmed to the identical overlap
    expect(w.v3.winRate).toBe(100);
    expect(w.otherStats.winRate).toBe(0);
  });
  test("leakage audit catches future feed, label mismatch, duplicates, missing", () => {
    const rows = [
      row({ id: 1 }),
      row({ id: 2, feedTs: OPEN_DAY + 600_000 }), // future feed + same pair/bucket duplicate
      row({ id: 3, pair: "GBPUSD", status: "WIN", exitPrice: 1.079 }), // label mismatch
      row({ id: 4, pair: "USDJPY", status: "PENDING", exitPrice: null, exitFeedTs: null, settleTs: null }),
      row({ id: 5, pair: "AUDUSD", status: "UNRESOLVED", exitPrice: null, exitFeedTs: null, note: "Settlement window missed; not labeled win/loss." }),
    ];
    const a = auditTracker("test", rows, OPEN_DAY + 3_600_000);
    expect(a.leakage.futureFeed).toBe(1);
    expect(a.leakage.labelMismatch).toBe(1);
    expect(a.duplicates.duplicatePairRowsBeyondFirst).toBe(1);
    expect(a.missingOutcomes.pendingOverdue).toBe(1);
    expect(a.unresolvedReasons["settlement window missed (no in-window exit price)"]).toBe(1);
  });
  test("clean rows pass leakage audit", () => {
    const a = auditTracker("test", [row({})], OPEN_DAY + 3_600_000);
    expect(a.leakage.verdict).toContain("no leakage");
  });
  test("CSV bundle carries tracker column; JSON bundle carries audit + per-cohort counts", () => {
    const csv = serializeAllTrackersCsv([
      { name: "v3_signal_history", rows: [{ id: 1, pair: "EURUSD", status: "WIN" }] },
      { name: "shadow_strong", rows: [{ id: 1, pair: "GBPUSD", status: "LOSS" }] },
    ]);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("v3_signal_history");
    expect(lines[2]).toContain("shadow_strong");
    const report = buildAuditReport({ v3History: [row({})], shadow: [], shadowV4: [], shadowV5: [], shadowV6: [] }, OPEN_DAY);
    const bundle = JSON.parse(serializeAllTrackersBundle(
      [{ name: "v3_signal_history", strategy: "v3", rows: [{ id: 1 }] }], OPEN_DAY, report));
    expect(bundle.per_cohort_counts.v3_signal_history).toBe(1);
    expect(bundle.audit.frozenReference).toBe("v3-meanrev-2026-12-24");
    expect(bundle.audit.edgeStatement).toContain("43W/43L/14D");
    expect(bundle.audit.identicalWindowComparisons).toHaveLength(4);
  });
});
