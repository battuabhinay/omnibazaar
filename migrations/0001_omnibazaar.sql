-- Omnibazaar Cloudflare D1 schema (SQLite dialect).
-- Apply to a real D1 database with:
--   npx wrangler d1 execute omnibazaar --file=./migrations/0001_omnibazaar.sql --remote
-- The same file is applied automatically to the local SQLite file used by `npm run dev`.
--
-- D1 is only reachable through the Worker's env.DB binding: there is no HTTP data
-- API and no anon key, so these tables are never exposed to browsers..

-- Marketplace state: one row per snapshot ("primary") holding the JSON document
-- the app loads on boot and writes back after every mutation.
CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Sign-in credentials. `id` is the marketplace user id (users[].id in app_state)
-- so a credential row and its profile row always agree.
CREATE TABLE IF NOT EXISTS auth_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  phone TEXT,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_users_phone ON auth_users (phone);

-- Short-lived mobile verification codes (hashed, single use).
CREATE TABLE IF NOT EXISTS auth_otps (
  phone TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- History of what signed-in customers, shopkeepers, delivery partners and the owner did.
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  user_id TEXT,
  role TEXT,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status INTEGER NOT NULL,
  details TEXT
);

CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log (user_id, created_at);
