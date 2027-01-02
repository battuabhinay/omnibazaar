-- Omnibazaar migration 0002: Email verification, auth metadata, and role-separated D1 tables.
-- Apply remotely with:
--   npx wrangler d1 execute omnibazaar --file=./migrations/0002_auth_and_location.sql --remote

-- Email verification OTPs (hashed, single-use, expiring, attempt-limited).
CREATE TABLE IF NOT EXISTS email_verifications (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Track verification flags and auth provider per credential.
ALTER TABLE auth_users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE auth_users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE auth_users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'email';

-- Role-separated customer directory (isolated from shopkeeper and delivery partner data).
CREATE TABLE IF NOT EXISTS customer_profiles (
  user_id TEXT PRIMARY KEY,
  email TEXT,
  phone TEXT,
  full_name TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  phone_verified INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Role-separated shopkeeper directory.
CREATE TABLE IF NOT EXISTS shopkeeper_profiles (
  supplier_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  city TEXT,
  pin_code TEXT,
  lat REAL,
  lng REAL,
  delivery_radius_km REAL,
  is_open INTEGER NOT NULL DEFAULT 1,
  is_verified INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shopkeeper_user ON shopkeeper_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_shopkeeper_pin ON shopkeeper_profiles (pin_code);

-- Role-separated delivery partner directory.
CREATE TABLE IF NOT EXISTS delivery_partner_profiles (
  rider_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  vehicle_type TEXT,
  is_online INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0,
  current_lat REAL,
  current_lng REAL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rider_user ON delivery_partner_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_rider_online ON delivery_partner_profiles (is_online, is_verified);
