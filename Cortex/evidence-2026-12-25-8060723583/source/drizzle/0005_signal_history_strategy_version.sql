ALTER TABLE signal_history ADD COLUMN strategy TEXT;
--> statement-breakpoint
UPDATE signal_history SET strategy = 'pre-v3-momentum' WHERE strategy IS NULL;
