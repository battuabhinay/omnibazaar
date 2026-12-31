import { getConfiguredOwnerEmail, readEnv, type RuntimeEnv } from "./runtimeEnv.ts";

/**
 * Session cookies are self-contained HMAC-SHA256 tokens signed with SESSION_SECRET.
 * Nothing about the session is stored server-side, so they work identically on
 * Cloudflare Workers and Node without a session table.
 */
const SESSION_COOKIE_NAME = "fb_session";
const OWNER_SESSION_COOKIE_NAME = "fb_owner_session";
const SESSION_TTL_SECONDS = 365 * 24 * 60 * 60; // 1 year (stay signed in until explicit Sign Out)

export interface ApiResponseOutput {
  status: number;
  headers?: Record<string, string>;
  body: unknown;
}

export function getHeader(headers: Record<string, string | undefined>, name: string): string {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && typeof v === "string") {
      return v;
    }
  }
  return "";
}

export function getSessionSecret(env?: RuntimeEnv): string {
  return readEnv("SESSION_SECRET", env).trim();
}

export function missingSessionSecretResponse(): ApiResponseOutput {
  return {
    status: 503,
    body: {
      success: false,
      authorized: false,
      error: "Sign-in is unavailable because SESSION_SECRET is not configured for this deployment.",
    },
  };
}

export function unauthorizedResponse(): ApiResponseOutput {
  return {
    status: 403,
    body: {
      authorized: false,
      error: "Access Denied. You are not authorized.",
    },
  };
}

function isSecureRequest(headers: Record<string, string | undefined>): boolean {
  const xfProto = getHeader(headers, "x-forwarded-proto").toLowerCase();
  if (xfProto.includes("https")) return true;
  const cfVisitor = getHeader(headers, "cf-visitor").toLowerCase();
  if (cfVisitor.includes('"scheme":"https"') || cfVisitor.includes("https")) return true;
  const origin = getHeader(headers, "origin").toLowerCase();
  if (origin.startsWith("https://")) return true;
  const referer = getHeader(headers, "referer").toLowerCase();
  if (referer.startsWith("https://")) return true;
  return false;
}

function buildCookieAttrs(headers: Record<string, string | undefined>, maxAge: number): string {
  const secure = isSecureRequest(headers);
  if (!secure) {
    return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
  }
  // SameSite=None for cross-site iframe previews, SameSite=Lax for same-origin Cloudflare Pages.
  const fetchSite = getHeader(headers, "sec-fetch-site").toLowerCase();
  const origin = getHeader(headers, "origin").toLowerCase();
  const host = getHeader(headers, "host").toLowerCase();
  const isCrossSite =
    fetchSite === "cross-site" || Boolean(origin && host && !origin.includes(`://${host}`));
  const sameSite = isCrossSite ? "None" : "Lax";
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=${sameSite}; Secure`;
}

function parseCookieHeader(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64u: string): string | null {
  try {
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signPayload(payload: Record<string, unknown>, env?: RuntimeEnv): Promise<string | null> {
  const secret = getSessionSecret(env);
  if (!secret) return null;
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, encoded);
  return `${encoded}.${sig}`;
}

async function readSignedPayload(
  raw: string,
  env?: RuntimeEnv
): Promise<Record<string, unknown> | null> {
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;
  const payload = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payload || !sig) return null;
  const secret = getSessionSecret(env);
  if (!secret) return null;
  const expected = await hmacSha256Hex(secret, payload);
  if (!constantTimeEqual(sig, expected)) return null;
  const decodedJson = fromBase64Url(payload);
  if (!decodedJson) return null;
  try {
    const parsed = JSON.parse(decodedJson);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function createSessionCookieHeader(
  userId: string,
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const value = await signPayload({ uid: userId, exp }, env);
  if (!value) throw new Error("SESSION_SECRET is not configured.");
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}

export function clearSessionCookieHeader(headers: Record<string, string | undefined>): string {
  return `${SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}

export async function readVerifiedSessionUserId(
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string | null> {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), SESSION_COOKIE_NAME);
  if (!raw) return null;
  const parsed = await readSignedPayload(raw, env);
  if (!parsed) return null;
  const uid = typeof parsed.uid === "string" ? parsed.uid : "";
  const exp = typeof parsed.exp === "number" ? parsed.exp : 0;
  if (!uid || !exp || exp < Math.floor(Date.now() / 1000)) return null;
  return uid;
}

export interface OwnerSessionIdentity {
  uid: string;
  email: string;
  name: string;
}

export async function createOwnerSessionCookieHeader(
  owner: OwnerSessionIdentity,
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const value = await signPayload(
    { uid: owner.uid, email: owner.email, name: owner.name, role: "admin", exp },
    env
  );
  if (!value) throw new Error("SESSION_SECRET is not configured.");
  return `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}

export function clearOwnerSessionCookieHeader(
  headers: Record<string, string | undefined>
): string {
  return `${OWNER_SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}

export async function readVerifiedOwnerSessionCookie(
  headers: Record<string, string | undefined>,
  ownerEmail: string,
  env?: RuntimeEnv
): Promise<OwnerSessionIdentity | null> {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), OWNER_SESSION_COOKIE_NAME);
  if (!raw) return null;
  const parsed = await readSignedPayload(raw, env);
  if (!parsed) return null;
  const email = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
  const exp = typeof parsed.exp === "number" ? parsed.exp : 0;
  if (
    parsed.role !== "admin" ||
    typeof parsed.uid !== "string" ||
    !email ||
    exp < Math.floor(Date.now() / 1000) ||
    email !== ownerEmail
  ) {
    return null;
  }
  return {
    uid: parsed.uid,
    email,
    name: typeof parsed.name === "string" && parsed.name ? parsed.name : "Marketplace Owner",
  };
}

export async function verifyOwnerRequest(
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<{ authorized: boolean; email?: string; uid?: string; name?: string }> {
  const ownerEmail = getConfiguredOwnerEmail(env);
  if (!ownerEmail) return { authorized: false };
  const owner = await readVerifiedOwnerSessionCookie(headers, ownerEmail, env);
  if (!owner) return { authorized: false };
  return { authorized: true, ...owner };
}
