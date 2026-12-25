CREATE TABLE shadow_v6_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  category TEXT NOT NULL,
  horizon INTEGER NOT NULL,
  signal TEXT NOT NULL,
  trend_signal TEXT NOT NULL,
  score INTEGER,
  confidence REAL,
  entry_price REAL NOT NULL,
  exit_price REAL,
  signal_ts INTEGER NOT NULL,
  eval_ts INTEGER NOT NULL,
  feed_ts INTEGER,
  feed_age_sec REAL,
  candle_ts INTEGER,
  settle_ts INTEGER,
  exit_feed_ts INTEGER,
  status TEXT NOT NULL,
  note TEXT,
  gates TEXT,
  strategy TEXT,
  session TEXT,
  preregistered_at INTEGER
);
--> statement-breakpoint
CREATE INDEX shadow_v6_signals_status_idx ON shadow_v6_signals (status);
--> statement-breakpoint
CREATE INDEX shadow_v6_signals_signal_ts_idx ON shadow_v6_signals (signal_ts);
