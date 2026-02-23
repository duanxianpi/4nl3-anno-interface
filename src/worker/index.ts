import { Hono } from "hono";

const app = new Hono<{ Bindings: Env }>();

// Initialize the database table (idempotent)
app.get("/api/init", async (c) => {
  await c.env.DB.prepare(
    `
		CREATE TABLE IF NOT EXISTS overlap (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			trial_index INTEGER NOT NULL,
			pair_id TEXT NOT NULL DEFAULT '',
			choice TEXT NOT NULL,
			created_at TEXT DEFAULT (datetime('now')),
			UNIQUE(user_id, trial_index)
		);
    CREATE TABLE IF NOT EXISTS ratings2 (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			trial_index INTEGER NOT NULL,
			pair_id TEXT NOT NULL DEFAULT '',
			choice TEXT NOT NULL,
			created_at TEXT DEFAULT (datetime('now')),
			UNIQUE(user_id, trial_index)
		);
    CREATE TABLE IF NOT EXISTS ratings (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id TEXT NOT NULL,
			trial_index INTEGER NOT NULL,
			pair_id TEXT NOT NULL DEFAULT '',
			choice TEXT NOT NULL,
			created_at TEXT DEFAULT (datetime('now')),
			UNIQUE(user_id, trial_index)
		)
	`,
  ).run();
  return c.json({ ok: true });
});

// Get user's progress — returns all their ratings so far
app.get("/api/progress", async (c) => {
  const user = c.req.query("user");
  const mode = c.req.query("mode"); // optional mode parameter
  if (!user) return c.json({ error: "missing user parameter" }, 400);

  const { results } = await c.env.DB.prepare(
    `SELECT trial_index, choice FROM ${mode === "overlap" ? "overlap" : "ratings2"} WHERE user_id = ? ORDER BY trial_index`,
  )
    .bind(user)
    .all();

  return c.json({ user, ratings: results });
});

// Submit a single rating
app.post("/api/rate", async (c) => {
  const body = await c.req.json<{
    user: string;
    mode?: string;
    trialIndex: number;
    pairId: string;
    choice: string;
  }>();

  if (!body.user || body.trialIndex == null || !body.pairId || !body.choice) {
    return c.json({ error: "missing fields" }, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO ${body.mode === "overlap" ? "overlap" : "ratings2"} (user_id, trial_index, pair_id, choice) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, trial_index) DO UPDATE SET pair_id = excluded.pair_id, choice = excluded.choice, created_at = datetime('now')`,
  )
    .bind(body.user, body.trialIndex, body.pairId, body.choice)
    .run();

  return c.json({ ok: true });
});

export default app;
