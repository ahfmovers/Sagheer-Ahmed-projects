import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const snapshots = sqliteTable(
  "snapshots",
  {
    pair: text("pair").notNull(),
    horizon: integer("horizon").notNull(),
    price: real("price"),
    signal: text("signal", { enum: ["UP", "DOWN", "WAIT"] }).notNull(),
    score: integer("score"),
    confidence: real("confidence"),
    risk: text("risk").notNull(),
    explanation: text("explanation").notNull(),
    indicators: text("indicators").notNull(),
    feedTs: integer("feed_ts"),
    fetchedAt: integer("fetched_at").notNull(),
    latencyMs: integer("latency_ms"),
    error: text("error"),
  },
  (t) => [primaryKey({ columns: [t.pair, t.horizon] })],
);

export const favorites = sqliteTable("favorites", {
  pair: text("pair").primaryKey(),
  createdAt: integer("created_at").notNull(),
});

export const paperTrades = sqliteTable("paper_trades", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  direction: text("direction", { enum: ["UP", "DOWN"] }).notNull(),
  amount: real("amount").notNull(),
  horizon: integer("horizon").notNull(),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  // Exit provenance (2026-12-25, manager checkpoint 8071265040): which
  // candidate settled the row — regular Yahoo quote vs completed-bar-close
  // proxy, with host. Null on historical rows (unknown, never backfilled)
  // and on OPEN/VOID rows (no exit price was used).
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  exitFeedTs: integer("exit_feed_ts"),
  entryTs: integer("entry_ts").notNull(),
  expiryTs: integer("expiry_ts").notNull(),
  status: text("status", { enum: ["OPEN", "WIN", "LOSS", "DRAW", "VOID"] }).notNull(),
  pnl: real("pnl"),
  note: text("note"),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  horizon: integer("horizon").notNull(),
  sound: integer("sound").notNull(),
  stake: real("stake").notNull(),
  maxDailyLoss: real("max_daily_loss").notNull(),
  maxConsecutiveLosses: integer("max_consecutive_losses").notNull(),
  maxTradesPerDay: integer("max_trades_per_day").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const signalHistory = sqliteTable("signal_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  horizon: integer("horizon").notNull(),
  signal: text("signal", { enum: ["UP", "DOWN"] }).notNull(),
  score: integer("score"),
  confidence: real("confidence"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  signalTs: integer("signal_ts").notNull(),
  evalTs: integer("eval_ts").notNull(),
  feedTs: integer("feed_ts"),
  feedAgeSec: real("feed_age_sec"),
  candleTs: integer("candle_ts"),
  settleTs: integer("settle_ts"),
  exitFeedTs: integer("exit_feed_ts"),
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  status: text("status", { enum: ["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"] }).notNull(),
  note: text("note"),
  strategy: text("strategy"),
});

// Parallel SHADOW strong-signal tracker (2026-12-24). Deliberately a separate
// table: shadow rows are never written to signal_history, never counted in
// the frozen v3 audit, and never mixed into v3 stats or exports. Paper only.
export const shadowSignals = sqliteTable("shadow_signals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  category: text("category").notNull(),
  horizon: integer("horizon").notNull(),
  signal: text("signal", { enum: ["UP", "DOWN"] }).notNull(),
  trendSignal: text("trend_signal", { enum: ["UP", "DOWN"] }).notNull(),
  score: integer("score"),
  confidence: real("confidence"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  signalTs: integer("signal_ts").notNull(),
  evalTs: integer("eval_ts").notNull(),
  feedTs: integer("feed_ts"),
  feedAgeSec: real("feed_age_sec"),
  candleTs: integer("candle_ts"),
  settleTs: integer("settle_ts"),
  exitFeedTs: integer("exit_feed_ts"),
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  status: text("status", { enum: ["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"] }).notNull(),
  note: text("note"),
  gates: text("gates"),
  strategy: text("strategy"),
});

// SHADOW v4 quality-gate tracker (2026-12-24, segment analysis in
// DATA-ANALYSIS.md). Third separate table: v4 rows are never written to
// signal_history or shadow_signals, never counted in v3 or shadow-strong
// stats/exports. Paper only, NOT APPROVED, hypothesis unproven.
export const shadowV4Signals = sqliteTable("shadow_v4_signals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  category: text("category").notNull(),
  horizon: integer("horizon").notNull(),
  signal: text("signal", { enum: ["UP", "DOWN"] }).notNull(),
  trendSignal: text("trend_signal", { enum: ["UP", "DOWN"] }).notNull(),
  score: integer("score"),
  confidence: real("confidence"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  signalTs: integer("signal_ts").notNull(),
  evalTs: integer("eval_ts").notNull(),
  feedTs: integer("feed_ts"),
  feedAgeSec: real("feed_age_sec"),
  candleTs: integer("candle_ts"),
  settleTs: integer("settle_ts"),
  exitFeedTs: integer("exit_feed_ts"),
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  status: text("status", { enum: ["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"] }).notNull(),
  note: text("note"),
  gates: text("gates"),
  strategy: text("strategy"),
});

// SHADOW v5 calm-selection tracker (preregistered 2026-12-24T16:04:00Z,
// before any v5 counting). Fourth separate table: v5 rows are never written
// to signal_history, shadow_signals or shadow_v4_signals, and never counted
// in v3/shadow-strong/v4 stats or exports. Paper only, NOT APPROVED,
// hypothesis unproven. Session + preregistration timestamp stored per row.
export const shadowV5Signals = sqliteTable("shadow_v5_signals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  category: text("category").notNull(),
  horizon: integer("horizon").notNull(),
  signal: text("signal", { enum: ["UP", "DOWN"] }).notNull(),
  trendSignal: text("trend_signal", { enum: ["UP", "DOWN"] }).notNull(),
  score: integer("score"),
  confidence: real("confidence"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  signalTs: integer("signal_ts").notNull(),
  evalTs: integer("eval_ts").notNull(),
  feedTs: integer("feed_ts"),
  feedAgeSec: real("feed_age_sec"),
  candleTs: integer("candle_ts"),
  settleTs: integer("settle_ts"),
  exitFeedTs: integer("exit_feed_ts"),
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  status: text("status", { enum: ["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"] }).notNull(),
  note: text("note"),
  gates: text("gates"),
  strategy: text("strategy"),
  session: text("session"),
  preregisteredAt: integer("preregistered_at"),
});

// SHADOW v6 turn-confirmation tracker (preregistered 2026-12-24T18:10:00Z,
// before any v6 counting). Fifth separate table: v6 rows are never written
// to signal_history, shadow_signals, shadow_v4_signals or shadow_v5_signals,
// and never counted in v3/shadow-strong/v4/v5 stats or exports. Paper only,
// NOT APPROVED, hypothesis unproven. Session + preregistration timestamp
// stored per row.
export const shadowV6Signals = sqliteTable("shadow_v6_signals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  pair: text("pair").notNull(),
  category: text("category").notNull(),
  horizon: integer("horizon").notNull(),
  signal: text("signal", { enum: ["UP", "DOWN"] }).notNull(),
  trendSignal: text("trend_signal", { enum: ["UP", "DOWN"] }).notNull(),
  score: integer("score"),
  confidence: real("confidence"),
  entryPrice: real("entry_price").notNull(),
  exitPrice: real("exit_price"),
  signalTs: integer("signal_ts").notNull(),
  evalTs: integer("eval_ts").notNull(),
  feedTs: integer("feed_ts"),
  feedAgeSec: real("feed_age_sec"),
  candleTs: integer("candle_ts"),
  settleTs: integer("settle_ts"),
  exitFeedTs: integer("exit_feed_ts"),
  exitSource: text("exit_source"),
  exitDeviationSec: real("exit_deviation_sec"),
  status: text("status", { enum: ["PENDING", "WIN", "LOSS", "DRAW", "UNRESOLVED"] }).notNull(),
  note: text("note"),
  gates: text("gates"),
  strategy: text("strategy"),
  session: text("session"),
  preregisteredAt: integer("preregistered_at"),
});
