// Row-count test for the full signal-history export (owner-only action
// `exportSignalHistory`). Proves the export is NOT capped at the Admin
// list's latest 100: with 290 history rows, CSV data lines and JSON
// row_count / signal_history length all equal the history count, and every
// required field is present. Paper/demo only; NOT APPROVED; no thresholds
// are touched by this test.
//
// Run: bun test tests/export-row-count.test.ts
import { describe, expect, test } from "bun:test";
import { __test } from "../server/src/actions";

const { serializeHistoryCsv, serializeHistoryJson, HISTORY_EXPORT_COLUMNS } = __test;

const REQUIRED_FIELDS = [
  "id", "eval_ts", "feed_ts", "exit_feed_ts", "note", "feed_age_sec",
  "candle_ts", "source_ts", "settlement_ts", "settlement_price",
  "pair", "horizon_min", "signal", "entry_price", "signal_ts", "status",
];

function makeHistory(count: number) {
  const base = Date.UTC(2026, 11, 24, 6, 0, 0);
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    pair: i % 2 ? "GBPUSD" : "EURUSD",
    horizon: 5,
    signal: (i % 2 ? "DOWN" : "UP") as "UP" | "DOWN",
    score: i % 2 ? -3 : 3,
    confidence: 0.8,
    entryPrice: 1.1 + i / 100000,
    exitPrice: 1.1 + (i + 1) / 100000,
    signalTs: base + i * 60_000,
    evalTs: base + i * 60_000 + 300_000,
    feedTs: base + i * 60_000 - 4_000,
    feedAgeSec: 4,
    candleTs: base + i * 60_000 - 300_000,
    settleTs: base + i * 60_000 + 301_000,
    exitFeedTs: base + i * 60_000 + 300_500,
    status: (i % 3 === 0 ? "WIN" : i % 3 === 1 ? "LOSS" : "DRAW") as "WIN" | "LOSS" | "DRAW",
    note: i === 0 ? 'note with, comma and "quote"' : null,
    strategy: "pre-v3-momentum",
  }));
}

describe("full signal-history export row count", () => {
  const history = makeHistory(290); // > the old latest-100 cap
  const historyCount = history.length;

  test("CSV export row count equals history count (not capped at 100)", () => {
    const csv = serializeHistoryCsv(history);
    const lines = csv.trimEnd().split("\n");
    const header = lines[0]?.split(",") ?? [];
    const dataRows = lines.length - 1;
    console.log(`history_count=${historyCount} csv_data_rows=${dataRows} csv_header_columns=${header.length}`);
    expect(dataRows).toBe(historyCount);
    expect(dataRows).toBeGreaterThan(100);
    for (const f of REQUIRED_FIELDS) expect(header).toContain(f);
    expect(header).toEqual([...HISTORY_EXPORT_COLUMNS]);
    // First and last ids both present: nothing truncated at either end.
    expect(lines[1]?.startsWith("1,")).toBe(true);
    expect(lines[lines.length - 1]?.startsWith("290,")).toBe(true);
    // Note with comma/quote is CSV-escaped, not row-splitting.
    expect(csv).toContain('"note with, comma and ""quote"""');
  });

  test("JSON export row count equals history count (not capped at 100)", () => {
    const parsed = JSON.parse(serializeHistoryJson(history, Date.UTC(2026, 11, 24, 12, 0, 0)));
    console.log(`history_count=${historyCount} json_row_count=${parsed.row_count} json_rows=${parsed.signal_history.length}`);
    expect(parsed.row_count).toBe(historyCount);
    expect(parsed.signal_history.length).toBe(historyCount);
    expect(parsed.signal_history.length).toBeGreaterThan(100);
    expect(parsed.paper_demo_only).toBe(true);
    expect(parsed.approved).toBe(false);
    const first = parsed.signal_history[0];
    const lastRow = parsed.signal_history[parsed.signal_history.length - 1];
    for (const f of REQUIRED_FIELDS) expect(first).toHaveProperty(f);
    expect(first.id).toBe(1);
    expect(lastRow.id).toBe(290);
    expect(first.source_ts).toBe(first.feed_ts);
    expect(first.settlement_ts).toBe(first.settle_ts);
    expect(first.settlement_price).toBe(first.exit_price);
    expect(first.note).toBe('note with, comma and "quote"');
  });

  test("empty history exports zero rows with header/columns intact", () => {
    const csv = serializeHistoryCsv([]);
    expect(csv.trimEnd().split("\n").length - 1).toBe(0);
    const parsed = JSON.parse(serializeHistoryJson([], Date.UTC(2026, 11, 24, 12, 0, 0)));
    expect(parsed.row_count).toBe(0);
    expect(parsed.signal_history.length).toBe(0);
    console.log("history_count=0 csv_data_rows=0 json_row_count=0");
  });
});
