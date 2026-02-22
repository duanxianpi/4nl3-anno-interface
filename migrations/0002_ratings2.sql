-- Stores each user's rating for each trial
CREATE TABLE IF NOT EXISTS ratings2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  trial_index INTEGER NOT NULL,
  pair_id TEXT NOT NULL DEFAULT '',
  choice TEXT NOT NULL,          -- 'text_a' or 'text_b'
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, trial_index)   -- one rating per trial per user
);
