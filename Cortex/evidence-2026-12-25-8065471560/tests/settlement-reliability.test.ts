import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

// Regression suite for GitHub Issue #11 comments 8065440352 / 8065471560
// (2026-12-25): unresolved growth from missed settlement windows despite a
// healthy 1-minute scheduler, and DOWN signals recorded while
// market-open-fresh was 0 on Christmas Day. Paper/demo, NOT APPROVED.
// V3 direction rules are untouched; these tests pin the recording gate and
// the settlement exit-quote selection only.

const T = __test as unknown as Record<string, any>;
const { classifyMarket, coverageCounts, settleDecision, exitInWindow, settleWindowMs } = T;
const pickExitQuote = T.pickExitQuote as (
  candidates: { price: number; feedTs: number | null; source: string }[],
  evalTs: number, horizon: number, now: number,
) => { price: number; feedTs: number; source: string } | null;

const XMAS = Date.parse("2026-12-25T11:48:00Z"); // 15:48 Dubai, Christmas
const OPEN_DAY = Date.parse("2026-12-22T10:00:00Z"); // ordinary Tuesday
const EVAL = Date.parse("2026-12-22T10:05:33Z"); // signal 10:00:33 + 5m

describe("holiday-thin recording gate (8065471560)", () => {
  test("Christmas fresh feed is holiday-thin and NOT tradable (WAIT)", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: XMAS - 20_000, error: null, candleComplete: true, now: XMAS, horizon: 5 });
    expect(m.status).toBe("OPEN_HOLIDAY_THIN_FRESH");
    expect(m.tradable).toBe(false);
  });
  test("coverage: market-open-fresh 0 + holiday-thin-fresh pairs emit 0 UP/DOWN", () => {
    const c = coverageCounts([
      { pair: "EURUSD", signal: "DOWN", feedTs: XMAS - 10_000, error: null, candleComplete: true },
      { pair: "GBPUSD", signal: "DOWN", feedTs: XMAS - 15_000, error: null, candleComplete: true },
      { pair: "USDJPY", signal: "DOWN", feedTs: XMAS - 5_000, error: null, candleComplete: true },
      { pair: "AUDUSD", signal: "WAIT", feedTs: XMAS - 600_000, error: null, candleComplete: true },
    ], XMAS, 5);
    expect(c.marketOpenFresh).toBe(0);
    expect(c.holidayThinFresh).toBe(3);
    expect(c.down).toBe(0);
    expect(c.up).toBe(0);
    expect(c.wait).toBe(4);
  });
  test("ordinary open fresh market stays tradable (V3 gate unchanged)", () => {
    const m = classifyMarket({ pair: "EURUSD", feedTs: OPEN_DAY - 10_000, error: null, candleComplete: true, now: OPEN_DAY, horizon: 5 });
    expect(m.status).toBe("OPEN_FRESH");
    expect(m.tradable).toBe(true);
  });
  test("weekend fresh-looking tick stays WAIT", () => {
    const SAT = Date.parse("2026-12-26T12:00:00Z");
    const m = classifyMarket({ pair: "EURUSD", feedTs: SAT - 5_000, error: null, candleComplete: true, now: SAT, horizon: 5 });
    expect(m.tradable).toBe(false);
  });
});

describe("settlement exit-quote selection: missed scans + stale quotes", () => {
  test("window is [eval-30s, eval+90s] at 5m, inclusive", () => {
    expect(settleWindowMs(5)).toBe(90_000);
    expect(exitInWindow(EVAL - 30_000, EVAL, 5)).toBe(true);
    expect(exitInWindow(EVAL + 90_000, EVAL, 5)).toBe(true);
    expect(exitInWindow(EVAL - 31_000, EVAL, 5)).toBe(false);
    expect(exitInWindow(EVAL + 91_000, EVAL, 5)).toBe(false);
    expect(exitInWindow(null, EVAL, 5)).toBe(false);
  });
  test("stale quote jumping over the window + 1m bar close in window settles", () => {
    const q = pickExitQuote([
      { price: 1.0800, feedTs: EVAL + 100_000, source: "regular" },
      { price: 1.0810, feedTs: EVAL + 27_000, source: "bar1m" },
    ], EVAL, 5, EVAL + 120_000);
    expect(q?.price).toBe(1.0810);
    expect(q?.source).toBe("bar1m");
  });
  test("missed scans: retrospective bar close settles after window end", () => {
    const q = pickExitQuote([
      { price: 1.0790, feedTs: EVAL + 27_000, source: "bar1m" },
    ], EVAL, 5, EVAL + 600_000);
    expect(q?.price).toBe(1.0790);
    expect(settleDecision("PENDING", q?.feedTs ?? null, EVAL, 5, EVAL + 600_000)).toBe("SETTLE");
  });
  test("no in-window candidate after deadline stays UNRESOLVED, never relabeled", () => {
    const q = pickExitQuote([
      { price: 1.08, feedTs: EVAL - 40_000, source: "regular" },
      { price: 1.09, feedTs: EVAL + 100_000, source: "regular" },
    ], EVAL, 5, EVAL + 600_000);
    expect(q).toBeNull();
    expect(settleDecision("PENDING", null, EVAL, 5, EVAL + 600_000)).toBe("UNRESOLVED");
  });
  test("stale pre-window quote only: WAIT before deadline, UNRESOLVED after", () => {
    expect(settleDecision("PENDING", EVAL - 40_000, EVAL, 5, EVAL + 60_000)).toBe("WAIT");
    expect(settleDecision("PENDING", EVAL - 40_000, EVAL, 5, EVAL + 91_000)).toBe("UNRESOLVED");
  });
  test("closest-to-eval candidate wins; regular quote preferred on tie", () => {
    const q = pickExitQuote([
      { price: 1.0810, feedTs: EVAL + 27_000, source: "bar1m" },
      { price: 1.0805, feedTs: EVAL + 5_000, source: "regular" },
      { price: 1.0795, feedTs: EVAL - 20_000, source: "bar1m" },
    ], EVAL, 5, EVAL + 120_000);
    expect(q?.price).toBe(1.0805);
    const tie = pickExitQuote([
      { price: 1.0810, feedTs: EVAL + 27_000, source: "bar1m" },
      { price: 1.0807, feedTs: EVAL + 27_000, source: "regular" },
    ], EVAL, 5, EVAL + 120_000);
    expect(tie?.source).toBe("regular");
  });
  test("future / incomplete bar (bar end after now) is never used", () => {
    const q = pickExitQuote([
      { price: 1.0810, feedTs: EVAL + 87_000, source: "bar1m" },
    ], EVAL, 5, EVAL + 30_000);
    expect(q).toBeNull();
  });
  test("null feedTs and non-finite prices are excluded", () => {
    const q = pickExitQuote([
      { price: 1.08, feedTs: null, source: "regular" },
      { price: Number.NaN, feedTs: EVAL + 5_000, source: "bar1m" },
    ], EVAL, 5, EVAL + 120_000);
    expect(q).toBeNull();
  });
  test("historical UNRESOLVED rows are never touched again (SKIP)", () => {
    expect(settleDecision("UNRESOLVED", EVAL + 5_000, EVAL, 5, EVAL + 600_000)).toBe("SKIP");
    expect(settleDecision("WIN", EVAL + 5_000, EVAL, 5, EVAL + 600_000)).toBe("SKIP");
  });
  test("horizon windows: 1m=45s, 15m capped 180s", () => {
    expect(settleWindowMs(1)).toBe(45_000);
    expect(settleWindowMs(15)).toBe(180_000);
    expect(exitInWindow(EVAL + 180_000, EVAL, 15)).toBe(true);
    expect(exitInWindow(EVAL + 181_000, EVAL, 15)).toBe(false);
  });
});
