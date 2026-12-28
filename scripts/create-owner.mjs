#!/usr/bin/env node
/**
 * Creates (or resets) the marketplace owner credential.
 *
 * Usage:
 *   node scripts/create-owner.mjs                       # local SQLite (data/omnibazaar.sqlite)
 *   node scripts/create-owner.mjs --remote              # live Cloudflare D1
 *   node scripts/create-owner.mjs --email owner@x.com --password "secret"
 *
 * The password is hashed with PBKDF2-SHA256 in exactly the format the Worker
 * verifies (see src/server/passwordHash.ts).
 */
import { randomBytes, webcrypto } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCHEMA_FILE = path.join(ROOT, "migrations", "0001_omnibazaar.sql");
const LOCAL_DB = path.join(ROOT, "data", "omnibazaar.sqlite");
const OWNER_ID = "usr-owner-admin";
const OWNER_NAME = "Marketplace Owner";
const PBKDF2_ITERATIONS = 120_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const D1_NAME = "omnibazaar";

function loadDotEnv() {
  const envFile = path.join(ROOT, ".env");
  if (!fs.existsSync(envFile)) return;
  try {
    process.loadEnvFile(envFile);
  } catch {
    /* Older Node: parse manually below */
  }
  if (process.env.OWNER_ADMIN_EMAIL) return;
  for (const line of fs.readFileSync(envFile, "utf-8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, "");
    if (!(match[1] in process.env)) process.env[match[1]] = value;
  }
}

function parseArgs(argv) {
  const args = { remote: false, email: "", password: "" };
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--remote") args.remote = true;
    else if (token === "--email") args.email = argv[++i] || "";
    else if (token === "--password") args.password = argv[++i] || "";
  }
  return args;
}

async function hashPassword(password) {
  const subtle = webcrypto.subtle;
  const salt = randomBytes(SALT_BYTES);
  const keyMaterial = await subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    HASH_BYTES * 8
  );
  const hash = Buffer.from(bits).toString("base64");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt.toString("base64")}$${hash}`;
}

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function buildUpsertSql(email, passwordHash) {
  const now = new Date().toISOString();
  return (
    `INSERT INTO auth_users (id, email, phone, full_name, password_hash, created_at, updated_at) ` +
    `VALUES (${sqlString(OWNER_ID)}, ${sqlString(email)}, NULL, ${sqlString(OWNER_NAME)}, ` +
    `${sqlString(passwordHash)}, ${sqlString(now)}, ${sqlString(now)}) ` +
    `ON CONFLICT(id) DO UPDATE SET email = excluded.email, password_hash = excluded.password_hash, ` +
    `full_name = excluded.full_name, updated_at = excluded.updated_at;`
  );
}

async function writeLocal(sql) {
  const { DatabaseSync } = await import("node:sqlite");
  fs.mkdirSync(path.dirname(LOCAL_DB), { recursive: true });
  const db = new DatabaseSync(LOCAL_DB);
  if (fs.existsSync(SCHEMA_FILE)) {
    db.exec(fs.readFileSync(SCHEMA_FILE, "utf-8"));
  }
  const existing = db.prepare("SELECT id FROM auth_users WHERE email = ?").get(email) || null;
  if (existing && existing.id !== OWNER_ID) {
    db.prepare("DELETE FROM auth_users WHERE id = ?").run(existing.id);
  }
  db.exec(sql);
  const row = db.prepare("SELECT id, email, full_name FROM auth_users WHERE id = ?").get(OWNER_ID);
  db.close();
  return { target: LOCAL_DB, row };
}

function writeRemote(sql) {
  const result = spawnSync(
    "npx",
    ["wrangler", "d1", "execute", D1_NAME, "--remote", "--yes", "--command", sql],
    { cwd: ROOT, encoding: "utf-8", shell: process.platform === "win32" }
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "wrangler d1 execute failed");
  }
  return result.stdout.trim().split(/\r?\n/).slice(-6).join("\n");
}

let email = "";
const args = parseArgs(process.argv);
loadDotEnv();
email = (args.email || process.env.OWNER_ADMIN_EMAIL || "").trim().toLowerCase();
if (!email) {
  console.error("No owner email. Set OWNER_ADMIN_EMAIL in .env or pass --email.");
  process.exit(1);
}

const password = args.password || process.env.OWNER_ADMIN_PASSWORD || randomBytes(12).toString("base64url");
if (!password || password.length < 8) {
  console.error("Owner password must be at least 8 characters.");
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const sql = buildUpsertSql(email, passwordHash);

if (args.remote) {
  console.log(`Writing owner credential to Cloudflare D1 (${D1_NAME}) for ${email} ...`);
  console.log(writeRemote(sql));
  console.log("\nOwner credential saved to D1.");
} else {
  const { target, row } = await writeLocal(sql);
  console.log(`Owner credential saved to ${target}`);
  console.log(`  id:    ${row?.id}`);
  console.log(`  email: ${row?.email}`);
  console.log(`  name:  ${row?.full_name}`);
}

if (!args.password && !process.env.OWNER_ADMIN_PASSWORD) {
  console.log(`\nGenerated owner password: ${password}`);
  console.log("Store it now - it is not shown again.");
}
