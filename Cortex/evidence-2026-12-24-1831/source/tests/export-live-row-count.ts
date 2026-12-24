// Live row-count check: run the export serializers over the actual
// signal_history rows in a given app.db (read-only) and prove
// export count == history count for both CSV and JSON.
// Usage: bun tests/export-live-row-count.ts <path-to-app.db>
import { Database } from "bun:sqlite";
import { __test } from "../server/src/actions";

const dbPath = process.argv[2];
if (!dbPath) { console.error("usage: bun tests/export-live-row-count.ts <path-to-app.db>"); process.exit(2); }
const db = new Database(dbPath, { readonly: true });
const raw = db.query("SELECT * FROM signal_history ORDER BY id ASC").all() as Record<string, unknown>[];
const rows = raw.map((r) => ({
  id: r.id as number, pair: r.pair as string, horizon: r.horizon as number,
  signal: r.signal as "UP" | "DOWN", score: r.score as number | null,
  confidence: r.confidence as number | null, entryPrice: r.entry_price as number,
  exitPrice: r.exit_price as number | null, signalTs: r.signal_ts as number,
  evalTs: r.eval_ts as number, feedTs: r.feed_ts as number | null,
  feedAgeSec: r.feed_age_sec as number | null, candleTs: r.candle_ts as number | null,
  settleTs: r.settle_ts as number | null, exitFeedTs: r.exit_feed_ts as number | null,
  status: r.status as "PENDING" | "WIN" | "LOSS" | "DRAW" | "UNRESOLVED",
  note: r.note as string | null,
}));
const historyCount = rows.length;
const csv = __test.serializeHistoryCsv(rows);
const csvDataRows = csv.trimEnd().split("\n").length - 1;
const json = JSON.parse(__test.serializeHistoryJson(rows, Date.now()));
console.log(`db=${dbPath}`);
console.log(`history_count=${historyCount} csv_data_rows=${csvDataRows} json_row_count=${json.row_count} json_rows=${json.signal_history.length}`);
console.log(`csv_header=${csv.split("\n")[0]}`);
const ok = csvDataRows === historyCount && json.row_count === historyCount && json.signal_history.length === historyCount;
console.log(ok ? "PASS export count equals history count (CSV and JSON)" : "FAIL export count != history count");
process.exit(ok ? 0 : 1);
