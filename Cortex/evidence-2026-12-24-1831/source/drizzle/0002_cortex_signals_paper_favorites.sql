DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE snapshots (
  pair TEXT NOT NULL,
  horizon INTEGER NOT NULL,
  price REAL,
  signal TEXT NOT NULL,
  score INTEGER,
  confidence REAL,
  risk TEXT NOT NULL,
  explanation TEXT NOT NULL,
  indicators TEXT NOT NULL,
  feed_ts INTEGER,
  fetched_at INTEGER NOT NULL,
  latency_ms INTEGER,
  error TEXT,
  PRIMARY KEY (pair, horizon)
);
--> statement-breakpoint
CREATE TABLE favorites (
  pair TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE paper_trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  direction TEXT NOT NULL,
  amount REAL NOT NULL,
  horizon INTEGER NOT NULL,
  entry_price REAL NOT NULL,
  exit_price REAL,
  entry_ts INTEGER NOT NULL,
  expiry_ts INTEGER NOT NULL,
  status TEXT NOT NULL,
  pnl REAL,
  note TEXT
);
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  horizon INTEGER NOT NULL,
  sound INTEGER NOT NULL,
  stake REAL NOT NULL,
  max_daily_loss REAL NOT NULL,
  max_consecutive_losses INTEGER NOT NULL,
  max_trades_per_day INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE signal_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  horizon INTEGER NOT NULL,
  signal TEXT NOT NULL,
  score INTEGER,
  confidence REAL,
  entry_price REAL NOT NULL,
  exit_price REAL,
  signal_ts INTEGER NOT NULL,
  eval_ts INTEGER NOT NULL,
  feed_ts INTEGER,
  status TEXT NOT NULL,
  note TEXT
);
