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
  emailVerified: boolean;
  phoneVerified: boolean;
  authProvider: "email" | "google" | "phone";
}

interface CredentialRow {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  password_hash: string;
  email_verified?: number | null;
  phone_verified?: number | null;
  auth_provider?: string | null;
}

function toCredential(row: CredentialRow | null): CredentialRecord | null {
  if (!row) return null;
  const provider =
    row.auth_provider === "google" || row.auth_provider === "phone"
      ? row.auth_provider
      : "email";
  return {
    id: row.id,
    email: row.email ? row.email.trim().toLowerCase() : null,
    phone: row.phone,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    emailVerified: Boolean(row.email_verified),
    phoneVerified: Boolean(row.phone_verified),
    authProvider: provider,
  };
}

const SELECT_COLUMNS =
  "id, email, phone, full_name, password_hash, email_verified, phone_verified, auth_provider";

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
      "INSERT INTO auth_users (id, email, phone, full_name, password_hash, email_verified, phone_verified, auth_provider, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      record.id,
      record.email ? record.email.trim().toLowerCase() : null,
      record.phone,
      record.fullName,
      record.passwordHash,
      record.emailVerified ? 1 : 0,
      record.phoneVerified ? 1 : 0,
      record.authProvider || "email",
      now,
      now
    )
    .run();
}

export async function markEmailVerified(db: SqlDatabase, id: string): Promise<void> {
  await db
    .prepare("UPDATE auth_users SET email_verified = 1, updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), id)
    .run();
}

export async function markPhoneVerified(db: SqlDatabase, id: string, phone: string): Promise<void> {
  await db
    .prepare("UPDATE auth_users SET phone = ?, phone_verified = 1, updated_at = ? WHERE id = ?")
    .bind(phone, new Date().toISOString(), id)
    .run();
}

export async function upsertCustomerProfileRow(
  db: SqlDatabase,
  record: {
    userId: string;
    email?: string | null;
    phone?: string | null;
    fullName: string;
    emailVerified: boolean;
    phoneVerified: boolean;
  }
): Promise<void> {
  try {
    await db
      .prepare(
        "INSERT INTO customer_profiles (user_id, email, phone, full_name, email_verified, phone_verified, updated_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(user_id) DO UPDATE SET email = excluded.email, phone = excluded.phone, " +
          "full_name = excluded.full_name, email_verified = excluded.email_verified, " +
          "phone_verified = excluded.phone_verified, updated_at = excluded.updated_at"
      )
      .bind(
        record.userId,
        record.email ? record.email.trim().toLowerCase() : null,
        record.phone || null,
        record.fullName,
        record.emailVerified ? 1 : 0,
        record.phoneVerified ? 1 : 0,
        new Date().toISOString()
      )
      .run();
  } catch (err) {
    console.warn("customer_profiles sync skipped:", err);
  }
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
