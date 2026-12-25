import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { __test } from "../server/src/actions";

// Regression suite for manager checkpoint 8071265040 (2026-12-25): exports
// had no exit_source, so regular-quote vs completed-bar-close exit
// provenance could not be evidenced. Provenance is now persisted on every
// tracker settlement (paper, v3, shadow-strong, v4, v5, v6) and included
// in every CSV/JSON export and the all-trackers bundle. Historical rows
// keep exit_source null (unknown, never backfilled). A bar close is a
// candle-close proxy, not an exact-expiry or broker quote. Paper/demo,
// NOT APPROVED; V3 baseline and V4 frozen rules untouched.

const T = __test as unknown as Record<string, any>;
const {
  formatExitSource, exitDeviationSec, pickExitQuote, settleDecision, EXIT_SOURCE_NOTE,
  historyExportRecord, serializeHistoryCsv, serializeHistoryJson, HISTORY_EXPORT_COLUMNS,
  shadowExportRecord, serializeShadowCsv, serializeShadowJson, SHADOW_EXPORT_COLUMNS,
  shadowV4ExportRecord, serializeShadowV4Csv, serializeShadowV4Json,
  shadowV5ExportRecord, serializeShadowV5Csv, serializeShadowV5Json, SHADOW_V5_EXPORT_COLUMNS,
  shadowV6ExportRecord, serializeShadowV6Csv, serializeShadowV6Json, SHADOW_V6_EXPORT_COLUMNS,
  serializeAllTrackersCsv, serializeAllTrackersBundle, ALL_TRACKERS_CSV_COLUMNS,
  auditTracker,
} = T;

const Q1 = "query1.finance.yahoo.com";
const Q2 = "query2.finance.yahoo.com";
const REG = `regular_quote@${Q1}`;
const BAR = `completed_1m_bar_close_proxy@${Q2}`;
const EVAL = Date.parse("2026-12-22T10:05:33Z");

const base = {
  id: 1, pair: "EURUSD", horizon: 5, signal: "UP", score: 3, confidence: 0.8,
  entryPrice: 1.08, exitPrice: 1.081, signalTs: EVAL - 300_000, evalTs: EVAL,
  feedTs: EVAL - 305_000, feedAgeSec: 5, candleTs: EVAL - 300_000,
  settleTs: EVAL + 10_000, exitFeedTs: EVAL + 5_000, exitDeviationSec: 5, status: "WIN",
  note: null, strategy: "v3-meanrev-2026-12-24",
};
const histRow = (over: Record<string, unknown> = {}) => ({ ...base, exitSource: REG, ...over }) as never;
const shadowRow = (over: Record<string, unknown> = {}) => ({
  ...base, category: "Major", trendSignal: "DOWN", gates: "{}", exitSource: BAR, ...over,
}) as never;
const v5Row = (over: Record<string, unknown> = {}) => ({
  ...base, category: "Major", trendSignal: "DOWN", gates: "{}", exitSource: REG,
  session: "Europe (12-17 Dubai)", preregisteredAt: Date.parse("2026-12-24T16:04:00Z"), ...over,
}) as never;

describe("exit_source format: regular quote vs bar-close proxy, with host", () => {
  test("regular quote and bar closes are named distinctly, proxy explicit", () => {
    expect(formatExitSource("regular", Q1)).toBe(REG);
    expect(formatExitSource("bar1m", Q2)).toBe(BAR);
    expect(formatExitSource("bar5m", Q1)).toBe(`completed_5m_bar_close_proxy@${Q1}`);
    expect(formatExitSource("regular", null)).toBe("regular_quote");
    expect(formatExitSource("bar1m")).toBe("completed_1m_bar_close_proxy");
    expect(BAR).toContain("proxy");
    expect(EXIT_SOURCE_NOTE).toContain("not a broker-exact expiry quote");
    expect(EXIT_SOURCE_NOTE).toContain("none = UNRESOLVED/VOID");
    expect(EXIT_SOURCE_NOTE).toContain("exit_deviation_sec = (exit_feed_ts - eval_ts)/1000");
    expect(EXIT_SOURCE_NOTE).toContain("null = settled before provenance");
    expect(EXIT_SOURCE_NOTE).toContain("never backfilled");
  });
  test("pickExitQuote preserves provenance for both candidate types", () => {
    const reg = pickExitQuote(
      [{ price: 1.081, feedTs: EVAL + 5_000, source: REG }], EVAL, 5, EVAL + 120_000);
    expect(reg?.source).toBe(REG);
    const bar = pickExitQuote(
      [{ price: 1.081, feedTs: EVAL + 27_000, source: BAR }], EVAL, 5, EVAL + 600_000);
    expect(bar?.source).toBe(BAR);
    // Tie at same timestamp: regular quote still preferred over bar proxy.
    const tie = pickExitQuote([
      { price: 1.082, feedTs: EVAL + 27_000, source: BAR },
      { price: 1.081, feedTs: EVAL + 27_000, source: REG },
    ], EVAL, 5, EVAL + 120_000);
    expect(tie?.source).toBe(REG);
    // Closest to eval still wins regardless of type.
    const closest = pickExitQuote([
      { price: 1.081, feedTs: EVAL + 80_000, source: REG },
      { price: 1.082, feedTs: EVAL + 10_000, source: BAR },
    ], EVAL, 5, EVAL + 120_000);
    expect(closest?.source).toBe(BAR);
  });
});

describe("exit_source persisted on every tracker settlement (wiring)", () => {
  const actions = readFileSync(new URL("../server/src/actions.ts", import.meta.url), "utf8");
  const schema = readFileSync(new URL("../server/src/schema.ts", import.meta.url), "utf8");
  const migration = readFileSync(
    new URL("../drizzle/0010_exit_source_provenance.sql", import.meta.url), "utf8");
  test("schema + migration add exit_source to all six tables, no backfill", () => {
    expect(schema.split('exitSource: text("exit_source")').length - 1).toBe(6);
    expect(schema.split('exitDeviationSec: real("exit_deviation_sec")').length - 1).toBe(6);
    for (const tbl of ["paper_trades", "signal_history", "shadow_signals",
      "shadow_v4_signals", "shadow_v5_signals", "shadow_v6_signals"]) {
      expect(migration).toContain(`ALTER TABLE ${tbl} ADD COLUMN exit_source TEXT;`);
      expect(migration).toContain(`ALTER TABLE ${tbl} ADD COLUMN exit_deviation_sec REAL;`);
    }
    expect(migration).toContain("ALTER TABLE paper_trades ADD COLUMN exit_feed_ts INTEGER;");
    expect(migration.toUpperCase()).not.toContain("UPDATE");
    expect(migration.toUpperCase()).not.toContain("DEFAULT");
  });
  test("settlement writes exitSource from the winning candidate (paper + 5 trackers)", () => {
    expect(actions.split("exitSource: p.source").length - 1).toBe(6);
    // Deviation persisted at settlement on paper + all 5 trackers.
    expect(actions.split("exitDeviationSec: exitDeviationSec(p.feedTs,").length - 1).toBe(6);
    // Missing quote: new UNRESOLVED/VOID rows record explicit none (paper + 5).
    expect(actions.split('exitSource: "none"').length - 1).toBe(6);
    // Candidates carry host-aware provenance at both construction sites.
    expect(actions).toContain('formatExitSource("regular", r.sourceHost)');
    expect(actions).toContain('formatExitSource("bar1m", br.sourceHost)');
    expect(actions).toContain("formatExitSource(`bar${args.horizon}m`, r.sourceHost)");
  });
});

describe("exit_source in every CSV/JSON export and the bundle", () => {
  test("v3 history: column, both values, historical null stays empty/null", () => {
    expect(HISTORY_EXPORT_COLUMNS).toContain("exit_source");
    const rows = [histRow(), histRow({ id: 2, exitSource: BAR }), histRow({ id: 3, exitSource: null })];
    const csv = serializeHistoryCsv(rows);
    expect(csv.split("\n")[0]).toContain("exit_source");
    expect(csv).toContain(REG);
    expect(csv).toContain(BAR);
    const json = JSON.parse(serializeHistoryJson(rows, EVAL));
    expect(json.columns).toContain("exit_source");
    expect(json.exit_source_note).toBe(EXIT_SOURCE_NOTE);
    expect(json.signal_history.map((r: any) => r.exit_source)).toEqual([REG, BAR, null]);
    expect(historyExportRecord(histRow({ exitSource: undefined })).exit_source).toBeNull();
  });
  test("shadow-strong + v4: column and values in CSV and JSON", () => {
    expect(SHADOW_EXPORT_COLUMNS).toContain("exit_source");
    expect(shadowExportRecord(shadowRow()).exit_source).toBe(BAR);
    expect(shadowV4ExportRecord(shadowRow({ exitSource: REG })).exit_source).toBe(REG);
    expect(serializeShadowCsv([shadowRow()])).toContain(BAR);
    expect(serializeShadowV4Csv([shadowRow()])).toContain(BAR);
    const sj = JSON.parse(serializeShadowJson([shadowRow()], EVAL));
    expect(sj.shadow_signals[0].exit_source).toBe(BAR);
    expect(sj.exit_source_note).toBe(EXIT_SOURCE_NOTE);
    const v4j = JSON.parse(serializeShadowV4Json([shadowRow({ exitSource: null })], EVAL));
    expect(v4j.shadow_v4_signals[0].exit_source).toBeNull();
    expect(v4j.exit_source_note).toBe(EXIT_SOURCE_NOTE);
  });
  test("v5 + v6: column and values in CSV and JSON", () => {
    expect(SHADOW_V5_EXPORT_COLUMNS).toContain("exit_source");
    expect(SHADOW_V6_EXPORT_COLUMNS).toContain("exit_source");
    expect(shadowV5ExportRecord(v5Row()).exit_source).toBe(REG);
    expect(shadowV6ExportRecord(v5Row({ exitSource: BAR })).exit_source).toBe(BAR);
    expect(serializeShadowV5Csv([v5Row()])).toContain(REG);
    expect(serializeShadowV6Csv([v5Row({ exitSource: BAR })])).toContain(BAR);
    const v5j = JSON.parse(serializeShadowV5Json([v5Row()], EVAL));
    expect(v5j.shadow_v5_signals[0].exit_source).toBe(REG);
    expect(v5j.exit_source_note).toBe(EXIT_SOURCE_NOTE);
    const v6j = JSON.parse(serializeShadowV6Json([v5Row({ exitSource: null })], EVAL));
    expect(v6j.shadow_v6_signals[0].exit_source).toBeNull();
    expect(v6j.exit_source_note).toBe(EXIT_SOURCE_NOTE);
  });
  test("all-trackers bundle: CSV column + JSON rows carry exit_source", () => {
    expect(ALL_TRACKERS_CSV_COLUMNS).toContain("exit_source");
    const sections = [
      { name: "v3_signal_history", strategy: "v3", rows: [historyExportRecord(histRow())] },
      { name: "shadow_strong", strategy: "s", rows: [shadowExportRecord(shadowRow())] },
      { name: "shadow_v5", strategy: "v5", rows: [shadowV5ExportRecord(v5Row({ exitSource: null }))] },
    ];
    const csv = serializeAllTrackersCsv(sections);
    expect(csv.split("\n")[0]).toContain("exit_source");
    expect(csv).toContain(REG);
    expect(csv).toContain(BAR);
    const bundle = JSON.parse(serializeAllTrackersBundle(sections, EVAL));
    expect(bundle.exit_source_note).toBe(EXIT_SOURCE_NOTE);
    expect(bundle.trackers.v3_signal_history.rows[0].exit_source).toBe(REG);
    expect(bundle.trackers.shadow_strong.rows[0].exit_source).toBe(BAR);
    expect(bundle.trackers.shadow_v5.rows[0].exit_source).toBeNull();
  });
  test("audit counts provenance; historical settled rows are unknown, not invented", () => {
    const rows = [
      { ...base, exitSource: REG },
      { ...base, id: 2, exitSource: BAR },
      { ...base, id: 3, exitSource: null },
      { ...base, id: 4, status: "UNRESOLVED", exitPrice: null, exitFeedTs: null, exitSource: "none", exitDeviationSec: null },
      { ...base, id: 5, status: "UNRESOLVED", exitPrice: null, exitFeedTs: null, exitSource: null, exitDeviationSec: null },
    ] as never[];
    const a = auditTracker("v3_only", rows, EVAL + 600_000);
    expect(a.exitProvenance.settled).toBe(3);
    expect(a.exitProvenance.byKind).toEqual({
      regular_quote: 1, completed_1m_bar_close_proxy: 1, unknown_historical: 1,
    });
    expect(a.exitProvenance.note).toBe(EXIT_SOURCE_NOTE);
    expect(a.exitProvenance.settledWithDeviation).toBe(3);
    expect(a.exitProvenance.unresolved).toBe(2);
    expect(a.exitProvenance.unresolvedExitSourceNone).toBe(1);
    expect(a.exitProvenance.unresolvedHistoricalNull).toBe(1);
  });
});

describe("exit deviation + missing quote + idempotent duplicate settlement", () => {
  test("deviation = (exit_feed_ts - eval_ts)/1000, signed, null without exit", () => {
    expect(exitDeviationSec(EVAL + 5_000, EVAL)).toBe(5);
    expect(exitDeviationSec(EVAL - 12_500, EVAL)).toBe(-12.5);
    expect(exitDeviationSec(EVAL, EVAL)).toBe(0);
    expect(exitDeviationSec(null, EVAL)).toBeNull();
  });
  test("missing quote past deadline => UNRESOLVED (recorded exit_source none)", () => {
    const q = pickExitQuote([
      { price: 1.08, feedTs: EVAL - 40_000, source: REG },
      { price: 1.09, feedTs: EVAL + 100_000, source: BAR },
    ], EVAL, 5, EVAL + 600_000);
    expect(q).toBeNull();
    expect(settleDecision("PENDING", q?.feedTs ?? null, EVAL, 5, EVAL + 600_000)).toBe("UNRESOLVED");
    // The UNRESOLVED write records exit_source "none" + null deviation
    // (wiring asserted above); export shows exactly that, not a guess.
    const rec = historyExportRecord(histRow({
      status: "UNRESOLVED", exitPrice: null, exitFeedTs: null,
      exitSource: "none", exitDeviationSec: null,
    }));
    expect(rec.exit_source).toBe("none");
    expect(rec.exit_deviation_sec).toBeNull();
  });
  test("duplicate settlement is idempotent: settled rows always SKIP", () => {
    for (const st of ["WIN", "LOSS", "DRAW", "UNRESOLVED"]) {
      // Even with a different, in-window candidate on a second settle pass,
      // status/source/deviation already stored are never rewritten.
      expect(settleDecision(st, EVAL + 5_000, EVAL, 5, EVAL + 600_000)).toBe("SKIP");
      expect(settleDecision(st, EVAL - 20_000, EVAL, 5, EVAL + 600_000)).toBe("SKIP");
      expect(settleDecision(st, null, EVAL, 5, EVAL + 600_000)).toBe("SKIP");
    }
  });
  test("export consistency: deviation recomputes, columns present, counts reconcile", () => {
    const rows = [
      histRow(),
      histRow({ id: 2, exitSource: BAR, exitFeedTs: EVAL + 27_000, exitDeviationSec: 27 }),
      histRow({ id: 3, exitSource: null, exitDeviationSec: null }), // historical: unknown, not backfilled
      histRow({ id: 4, status: "UNRESOLVED", exitPrice: null, exitFeedTs: null, exitSource: "none", exitDeviationSec: null }),
    ];
    const json = JSON.parse(serializeHistoryJson(rows, EVAL));
    expect(json.row_count).toBe(rows.length);
    expect(json.signal_history.length).toBe(rows.length);
    expect(json.columns).toContain("exit_source");
    expect(json.columns).toContain("exit_deviation_sec");
    for (const r of json.signal_history) {
      if (r.exit_source !== null && r.exit_source !== "none")
        expect(r.exit_deviation_sec).toBe((r.exit_feed_ts - r.eval_ts) / 1000);
      else expect(r.exit_deviation_sec).toBeNull();
    }
    const csvLines = serializeHistoryCsv(rows).trimEnd().split("\n");
    expect(csvLines.length - 1).toBe(rows.length);
    expect(csvLines[0]).toContain("exit_deviation_sec");
    // Bundle counts reconcile with section rows.
    const sections = [
      { name: "v3_signal_history", strategy: "v3", rows: rows.map((r: never) => historyExportRecord(r)) },
      { name: "shadow_strong", strategy: "s", rows: [shadowExportRecord(shadowRow())] },
    ];
    const bundle = JSON.parse(serializeAllTrackersBundle(sections, EVAL));
    expect(bundle.total_rows).toBe(5);
    expect(bundle.per_cohort_counts).toEqual({ v3_signal_history: 4, shadow_strong: 1 });
    expect(bundle.trackers.shadow_strong.rows[0].exit_deviation_sec).toBe(5);
    expect(ALL_TRACKERS_CSV_COLUMNS).toContain("exit_deviation_sec");
    expect(serializeAllTrackersCsv(sections).trimEnd().split("\n").length - 1).toBe(5);
  });
});
