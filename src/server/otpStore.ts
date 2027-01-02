import type { SqlDatabase } from "./sqlDatabase.ts";

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

export async function getOtpResendWaitSeconds(db: SqlDatabase, phone: string): Promise<number> {
  const row = await db
    .prepare("SELECT created_at FROM auth_otps WHERE phone = ?")
    .bind(phone)
    .first<{ created_at: number }>();
  if (!row?.created_at) return 0;
  const elapsed = Date.now() - row.created_at;
  if (elapsed >= OTP_RESEND_COOLDOWN_MS) return 0;
  return Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
}

async function hashCode(phone: string, code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${phone}:${code}`)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateOtpCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const value = new DataView(bytes.buffer).getUint32(0) % 900000;
  return String(100000 + value);
}

export async function saveOtp(db: SqlDatabase, phone: string, code: string): Promise<void> {
  const now = Date.now();
  await db
    .prepare(
      "INSERT INTO auth_otps (phone, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?) " +
        "ON CONFLICT(phone) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, " +
        "attempts = 0, created_at = excluded.created_at"
    )
    .bind(phone, await hashCode(phone, code), now + OTP_TTL_MS, now)
    .run();
}

export type OtpVerifyResult = "ok" | "invalid" | "expired" | "missing" | "too-many";

export async function consumeOtp(
  db: SqlDatabase,
  phone: string,
  code: string
): Promise<OtpVerifyResult> {
  const row = await db
    .prepare("SELECT code_hash, expires_at, attempts FROM auth_otps WHERE phone = ?")
    .bind(phone)
    .first<{ code_hash: string; expires_at: number; attempts: number }>();
  if (!row) return "missing";
  if (row.attempts >= MAX_OTP_ATTEMPTS) return "too-many";
  if (Date.now() > row.expires_at) {
    await deleteOtp(db, phone);
    return "expired";
  }
  const expected = await hashCode(phone, code);
  if (expected !== row.code_hash) {
    await db
      .prepare("UPDATE auth_otps SET attempts = attempts + 1 WHERE phone = ?")
      .bind(phone)
      .run();
    return "invalid";
  }
  await deleteOtp(db, phone);
  return "ok";
}

export async function deleteOtp(db: SqlDatabase, phone: string): Promise<void> {
  await db.prepare("DELETE FROM auth_otps WHERE phone = ?").bind(phone).run();
}
