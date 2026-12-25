ALTER TABLE paper_trades ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE paper_trades ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE signal_history ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE signal_history ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE shadow_signals ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE shadow_signals ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE shadow_v4_signals ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE shadow_v4_signals ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE shadow_v5_signals ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE shadow_v5_signals ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE shadow_v6_signals ADD COLUMN exit_source TEXT;
--> statement-breakpoint
ALTER TABLE shadow_v6_signals ADD COLUMN exit_deviation_sec REAL;
--> statement-breakpoint
ALTER TABLE paper_trades ADD COLUMN exit_feed_ts INTEGER;
