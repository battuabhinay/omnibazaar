import type { SqlDatabase } from "./sqlDatabase.ts";

const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;
const MAX_EMAIL_OTP_ATTEMPTS = 5;
export const EMAIL_RESEND_COOLDOWN_MS = 60 * 1000;

async function hashEmailCode(email: string, code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`email:${email.trim().toLowerCase()}:${code}`)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateEmailOtpCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const value = new DataView(bytes.buffer).getUint32(0) % 900000;
  return String(100000 + value);
}

export async function getEmailResendWaitSeconds(
  db: SqlDatabase,
  email: string
): Promise<number> {
  const row = await db
    .prepare("SELECT last_sent_at FROM email_verifications WHERE email = ?")
    .bind(email.trim().toLowerCase())
    .first<{ last_sent_at: number }>();
  if (!row?.last_sent_at) return 0;
  const elapsed = Date.now() - row.last_sent_at;
  if (elapsed >= EMAIL_RESEND_COOLDOWN_MS) return 0;
  return Math.ceil((EMAIL_RESEND_COOLDOWN_MS - elapsed) / 1000);
}

export async function saveEmailOtp(
  db: SqlDatabase,
  email: string,
  code: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const now = Date.now();
  await db
    .prepare(
      "INSERT INTO email_verifications (email, code_hash, expires_at, attempts, last_sent_at, created_at) " +
        "VALUES (?, ?, ?, 0, ?, ?) " +
        "ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, " +
        "attempts = 0, last_sent_at = excluded.last_sent_at, created_at = excluded.created_at"
    )
    .bind(cleanEmail, await hashEmailCode(cleanEmail, code), now + EMAIL_OTP_TTL_MS, now, now)
    .run();
}

export type EmailOtpVerifyResult = "ok" | "invalid" | "expired" | "missing" | "too-many";

export async function consumeEmailOtp(
  db: SqlDatabase,
  email: string,
  code: string
): Promise<EmailOtpVerifyResult> {
  const cleanEmail = email.trim().toLowerCase();
  const row = await db
    .prepare("SELECT code_hash, expires_at, attempts FROM email_verifications WHERE email = ?")
    .bind(cleanEmail)
    .first<{ code_hash: string; expires_at: number; attempts: number }>();
  if (!row) return "missing";
  if (row.attempts >= MAX_EMAIL_OTP_ATTEMPTS) return "too-many";
  if (Date.now() > row.expires_at) {
    await deleteEmailOtp(db, cleanEmail);
    return "expired";
  }
  const expected = await hashEmailCode(cleanEmail, code);
  if (expected !== row.code_hash) {
    await db
      .prepare("UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?")
      .bind(cleanEmail)
      .run();
    return "invalid";
  }
  await deleteEmailOtp(db, cleanEmail);
  return "ok";
}

export async function deleteEmailOtp(db: SqlDatabase, email: string): Promise<void> {
  await db
    .prepare("DELETE FROM email_verifications WHERE email = ?")
    .bind(email.trim().toLowerCase())
    .run();
}
