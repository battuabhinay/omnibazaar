import type { SqlDatabase } from "./sqlDatabase.ts";

/**
 * Credential rows live in D1 (`auth_users`). `id` is the marketplace user id so a
 * credential and its profile row in `app_state` always point at each other.
 */
export interface CredentialRecord {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  passwordHash: string;
}

interface CredentialRow {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  password_hash: string;
}

function toCredential(row: CredentialRow | null): CredentialRecord | null {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email ? row.email.trim().toLowerCase() : null,
    phone: row.phone,
    fullName: row.full_name,
    passwordHash: row.password_hash,
  };
}

const SELECT_COLUMNS = "id, email, phone, full_name, password_hash";

export async function findCredentialByEmail(
  db: SqlDatabase,
  email: string
): Promise<CredentialRecord | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_COLUMNS} FROM auth_users WHERE LOWER(email) = ?`)
    .bind(email.trim().toLowerCase())
    .first<CredentialRow>();
  return toCredential(row);
}

export async function findCredentialByPhone(
  db: SqlDatabase,
  phone: string
): Promise<CredentialRecord | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_COLUMNS} FROM auth_users WHERE phone = ?`)
    .bind(phone)
    .first<CredentialRow>();
  return toCredential(row);
}

export async function findCredentialById(
  db: SqlDatabase,
  id: string
): Promise<CredentialRecord | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_COLUMNS} FROM auth_users WHERE id = ?`)
    .bind(id)
    .first<CredentialRow>();
  return toCredential(row);
}

export async function insertCredential(db: SqlDatabase, record: CredentialRecord): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      "INSERT INTO auth_users (id, email, phone, full_name, password_hash, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      record.id,
      record.email ? record.email.trim().toLowerCase() : null,
      record.phone,
      record.fullName,
      record.passwordHash,
      now,
      now
    )
    .run();
}

/** Links an existing credential row to a marketplace user id created later. */
export async function updateCredentialProfile(
  db: SqlDatabase,
  id: string,
  patch: { fullName?: string; phone?: string | null }
): Promise<void> {
  if (patch.fullName !== undefined) {
    await db
      .prepare("UPDATE auth_users SET full_name = ?, updated_at = ? WHERE id = ?")
      .bind(patch.fullName, new Date().toISOString(), id)
      .run();
  }
  if (patch.phone !== undefined) {
    await db
      .prepare("UPDATE auth_users SET phone = ?, updated_at = ? WHERE id = ?")
      .bind(patch.phone, new Date().toISOString(), id)
      .run();
  }
}
