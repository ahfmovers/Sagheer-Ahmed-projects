ALTER TABLE signal_history ADD COLUMN feed_age_sec REAL;
--> statement-breakpoint
ALTER TABLE signal_history ADD COLUMN candle_ts INTEGER;
--> statement-breakpoint
ALTER TABLE signal_history ADD COLUMN settle_ts INTEGER;
--> statement-breakpoint
ALTER TABLE signal_history ADD COLUMN exit_feed_ts INTEGER;
