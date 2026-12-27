import { authorize, redact } from "./accessControl.ts";
import { marketplaceDb } from "./marketplaceDb.ts";
import { getConfiguredOwnerEmail, getSupabaseConfig, isSupabaseConfigured, type RuntimeEnv } from "./supabaseStore.ts";
import type { UserRole } from "../types/marketplace.ts";
import type { RealtimeEvent } from "./realtimeBroadcaster.ts";
import { getEffectiveRiderStatus, validateRiderDocuments } from "../lib/riderVerification.ts";
import { getGovKycConfig, runGovernmentVerification } from "./govKycService.ts";

export interface ApiRequestInput {
  method: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Record<string, string | undefined>;
  body: any;
  env?: RuntimeEnv;
  onBroadcast?: (message: RealtimeEvent) => void;
}

export interface ApiResponseOutput {
  status: number;
  headers?: Record<string, string>;
  body: any;
}

function getHeader(headers: Record<string, string | undefined>, name: string): string {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && typeof v === "string") {
      return v;
    }
  }
  return "";
}

function readEnv(key: string, env?: RuntimeEnv): string {
  if (env && typeof env[key] === "string") return env[key] as string;
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key] as string;
  }
  return "";
}

const OWNER_SESSION_COOKIE_NAME = "fb_owner_session";

function getSupabaseAuthKey(env?: RuntimeEnv): string {
  return getSupabaseConfig(env).authKey;
}

function normalizeIndianPhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const nationalNumber =
    digits.length === 10
      ? digits
      : digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : "";
  return nationalNumber ? `+91${nationalNumber}` : null;
}

function getSupabaseErrorMessage(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const errorData = data as Record<string, unknown>;
  for (const key of ["error_description", "msg", "message", "error", "error_code", "code"]) {
    const value = errorData[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function missingSessionSecretResponse(): ApiResponseOutput {
  return {
    status: 503,
    body: {
      success: false,
      authorized: false,
      error: "Sign-in is unavailable because SESSION_SECRET is not configured for this deployment.",
    },
  };
}

function buildCookieAttrs(
  headers: Record<string, string | undefined>,
  maxAge: number
): string {
  const secure = isSecureRequest(headers);
  if (!secure) {
    return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
  }
  // Use SameSite=None; Secure for cross-site iframe previews (e.g. AI Studio),
  // and SameSite=Lax; Secure for same-origin Cloudflare Pages & custom domains.
  const fetchSite = getHeader(headers, "sec-fetch-site").toLowerCase();
  const origin = getHeader(headers, "origin").toLowerCase();
  const host = getHeader(headers, "host").toLowerCase();
  const isCrossSite =
    fetchSite === "cross-site" ||
    Boolean(origin && host && !origin.includes(`://${host}`));
  const sameSite = isCrossSite ? "None" : "Lax";
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=${sameSite}; Secure`;
}

async function createOwnerSessionCookieHeader(
  owner: { uid: string; email: string; name: string },
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = toBase64Url(
    JSON.stringify({ uid: owner.uid, email: owner.email, name: owner.name, role: "admin", exp })
  );
  const secret = getSessionSecret(env);
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  const sig = await hmacSha256Hex(secret, payload);
  const value = `${payload}.${sig}`;
  return `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}

function clearOwnerSessionCookieHeader(headers: Record<string, string | undefined>): string {
  return `${OWNER_SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}

async function readVerifiedOwnerSessionCookie(
  headers: Record<string, string | undefined>,
  ownerEmail: string,
  env?: RuntimeEnv
): Promise<{ uid: string; email: string; name: string } | null> {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), OWNER_SESSION_COOKIE_NAME);
  if (!raw) return null;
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
    const parsed = JSON.parse(decodedJson) as {
      uid?: string;
      email?: string;
      name?: string;
      role?: string;
      exp?: number;
    };
    if (
      parsed.role !== "admin" ||
      !parsed.uid ||
      !parsed.email ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000) ||
      parsed.email.trim().toLowerCase() !== ownerEmail
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email.trim().toLowerCase(),
      name: parsed.name || "Marketplace Owner",
    };
  } catch {
    return null;
  }
}

async function verifyOwnerRequest(
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<{ authorized: boolean; email?: string; uid?: string; name?: string }> {
  const ownerEmail = getConfiguredOwnerEmail(env);
  if (!ownerEmail) return { authorized: false };

  // 1. Check signed HttpOnly owner session cookie
  const cookieOwner = await readVerifiedOwnerSessionCookie(headers, ownerEmail, env);
  if (cookieOwner) {
    return { authorized: true, ...cookieOwner };
  }

  // 2. Fallback: verify Supabase Auth Bearer access token directly with Supabase /auth/v1/user
  const authHeader = getHeader(headers, "authorization");
  const accessToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!accessToken) return { authorized: false };

  const { url } = getSupabaseConfig(env);
  const apiKey = getSupabaseAuthKey(env);
  if (!url || !apiKey) return { authorized: false };

  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return { authorized: false };
    const sbUser = (await res.json()) as {
      id?: string;
      email?: string;
      email_confirmed_at?: string | null;
      user_metadata?: { full_name?: string; name?: string };
    };
    const email = String(sbUser.email || "").trim().toLowerCase();
    if (!sbUser.id || !email || email !== ownerEmail || !sbUser.email_confirmed_at) {
      return { authorized: false };
    }
    return {
      authorized: true,
      email,
      uid: sbUser.id,
      name: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || "Marketplace Owner",
    };
  } catch {
    return { authorized: false };
  }
}

function unauthorizedResponse(): ApiResponseOutput {
  return {
    status: 403,
    body: {
      authorized: false,
      error: "Access Denied. You are not authorized.",
    },
  };
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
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

const SESSION_COOKIE_NAME = "fb_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

function getSessionSecret(env?: RuntimeEnv): string {
  return readEnv("SESSION_SECRET", env).trim();
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64u: string): string | null {
  try {
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseCookieHeader(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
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

async function createSessionCookieHeader(
  userId: string,
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = toBase64Url(JSON.stringify({ uid: userId, exp }));
  const secret = getSessionSecret(env);
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  const sig = await hmacSha256Hex(secret, payload);
  const value = `${payload}.${sig}`;
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}

function clearSessionCookieHeader(headers: Record<string, string | undefined>): string {
  return `${SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}

async function readVerifiedSessionUserId(
  headers: Record<string, string | undefined>,
  env?: RuntimeEnv
): Promise<string | null> {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), SESSION_COOKIE_NAME);
  if (!raw) return null;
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
    const parsed = JSON.parse(decodedJson) as { uid?: string; exp?: number };
    if (!parsed.uid || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

let currentActiveRole: Exclude<UserRole, "admin"> = "customer";

export async function handleApiRequest(input: ApiRequestInput): Promise<ApiResponseOutput> {
  await marketplaceDb.ensureHydrated(input.env);
  const caller = {
    uid: await readVerifiedSessionUserId(input.headers, input.env),
    isOwner: (await verifyOwnerRequest(input.headers, input.env)).authorized,
  };
  const body = input.body && typeof input.body === "object" ? { ...(input.body as object) } : input.body;
  const searchParams = new URLSearchParams(input.searchParams);
  const blocked = authorize(caller, input.method.toUpperCase(), input.pathname, searchParams, body);
  if (blocked) return blocked;
  const result = await routeApiRequest({ ...input, body, searchParams });
  return { ...result, body: redact(caller, input.pathname, result.body) };
}

async function routeApiRequest(input: ApiRequestInput): Promise<ApiResponseOutput> {
  const { method, pathname, searchParams, headers, body, env, onBroadcast } = input;
  const upperMethod = method.toUpperCase();
  const broadcast = (type: Exclude<RealtimeEvent["type"], "ping">, data: any) => {
    onBroadcast?.({ type, data } as RealtimeEvent);
  };

  await marketplaceDb.ensureHydrated(env);

  // --- Health & Realtime Status ---
  if (upperMethod === "GET" && pathname === "/api/health") {
    const isEdge =
      Boolean(env?.CF_PAGES) ||
      Boolean(readEnv("VERCEL", env));
    return {
      status: 200,
      body: {
        ok: true,
        brand: marketplaceDb.getStorefront().brandName || "Omnibazaar",
        version: "1.0.0",
        type: "Hyperlocal Quick-Commerce Marketplace",
        deliveryWindow: "5–10 minutes",
        prepaidOnly: true,
        deliveryCharge: 20,
        riderShare: 10,
        platformShare: 10,
        supplierCancellationPenalty: 20,
        realtimeWebSocket: !isEdge,
        database: isSupabaseConfigured(env) ? "supabase" : "local-json",
        supabaseAuthConfigured: getSupabaseConfig(env).authConfigured,
        sessionSecretConfigured: Boolean(getSessionSecret(env)),
        ownerEmailConfigured: Boolean(getConfiguredOwnerEmail(env)),
        govKycConfigured: getGovKycConfig(env).configured,
        govKycProvider: getGovKycConfig(env).configured ? getGovKycConfig(env).provider : null,
        hosting: env?.CF_PAGES ? "cloudflare" : readEnv("VERCEL", env) ? "vercel" : "node",
      },
    };
  }

  if (upperMethod === "GET" && pathname === "/api/realtime/status") {
    const isEdge = Boolean(env?.CF_PAGES) || Boolean(readEnv("VERCEL", env));
    return {
      status: 200,
      body: {
        wsConnected: !isEdge,
        mode: isEdge ? "polling" : "websocket",
        timestamp: Date.now(),
      },
    };
  }

  // --- Public Storefront Templates & Images ---
  if (upperMethod === "GET" && pathname === "/api/storefront") {
    return { status: 200, body: marketplaceDb.getStorefront() };
  }

  // --- Auth & Persistent Session ---
  if (upperMethod === "GET" && pathname === "/api/auth/me") {
    const sessionUid = await readVerifiedSessionUserId(headers, env);
    if (!sessionUid) {
      return {
        status: 200,
        body: {
          authenticated: false,
          user: null,
          activeRole: "customer",
          supplierProfile: null,
          supplierShops: [],
          riderProfile: null,
        },
      };
    }
    const user = marketplaceDb.getUserById(sessionUid);
    if (!user) {
      return {
        status: 200,
        headers: { "Set-Cookie": clearSessionCookieHeader(headers) },
        body: {
          authenticated: false,
          user: null,
          activeRole: "customer",
          supplierProfile: null,
          supplierShops: [],
          riderProfile: null,
        },
      };
    }
    const phoneDigits = String(user.phone || "").replace(/\D/g, "").slice(-10);
    const emailLower = String(user.email || "").trim().toLowerCase();
    const supplierShopsByUser = marketplaceDb.getSuppliersByUserId(user.id);
    const matchedSupplier =
      supplierShopsByUser[0] ||
      marketplaceDb.getSuppliers().find(
        (s) =>
          (emailLower && (s.email || "").trim().toLowerCase() === emailLower) ||
          (phoneDigits.length === 10 && s.phone.replace(/\D/g, "").slice(-10) === phoneDigits)
      ) ||
      null;
    const riderProfile =
      marketplaceDb.getRiderByUserId(user.id) ||
      marketplaceDb.getRiders().find(
        (r) => phoneDigits.length === 10 && r.phone.replace(/\D/g, "").slice(-10) === phoneDigits
      ) ||
      null;
    const finalRole: Exclude<UserRole, "admin"> = matchedSupplier
      ? "supplier"
      : riderProfile
      ? "delivery"
      : "customer";
    return {
      status: 200,
      body: {
        authenticated: true,
        user: { ...user, role: finalRole },
        activeRole: finalRole,
        supplierProfile: matchedSupplier,
        supplierShops: supplierShopsByUser.length > 0 ? supplierShopsByUser : matchedSupplier ? [matchedSupplier] : [],
        riderProfile,
      },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/auth/logout") {
    return {
      status: 200,
      headers: { "Set-Cookie": clearSessionCookieHeader(headers) },
      body: { success: true },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/auth/switch-role") {
    const { role } = (body || {}) as { role: UserRole };
    if (role === "admin") {
      return { status: 403, body: { error: "Access Denied. You are not authorized." } };
    }
    if (!["customer", "supplier", "delivery"].includes(role)) {
      return { status: 400, body: { error: "Invalid role specified." } };
    }
    currentActiveRole = role as Exclude<UserRole, "admin">;
    const user = marketplaceDb.getUserByRole(currentActiveRole);
    return { status: 200, body: { success: true, activeRole: currentActiveRole, user } };
  }

  if (upperMethod === "GET" && pathname === "/api/auth/config") {
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return {
        status: 200,
        body: { emailEnabled: false, googleEnabled: false, phoneEnabled: false, signupEnabled: false },
      };
    }
    try {
      const sbRes = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: apiKey },
      });
      if (!sbRes.ok) {
        return {
          status: 200,
          body: { emailEnabled: true, googleEnabled: false, phoneEnabled: false, signupEnabled: true },
        };
      }
      const settings = (await sbRes.json().catch(() => ({}))) as {
        disable_signup?: boolean;
        external?: { email?: boolean; google?: boolean; phone?: boolean };
      };
      return {
        status: 200,
        body: {
          emailEnabled: settings.external?.email !== false,
          googleEnabled: settings.external?.google === true,
          phoneEnabled: settings.external?.phone === true,
          signupEnabled: settings.disable_signup !== true,
        },
      };
    } catch {
      return {
        status: 200,
        body: { emailEnabled: true, googleEnabled: false, phoneEnabled: false, signupEnabled: true },
      };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/auth/oauth/google") {
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return {
        status: 503,
        body: { success: false, error: "Google sign-in is temporarily unavailable. Please use Email & Password." },
      };
    }
    try {
      const sbRes = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: apiKey },
      });
      if (sbRes.ok) {
        const settings = (await sbRes.json().catch(() => ({}))) as {
          external?: { google?: boolean };
        };
        if (settings.external?.google !== true) {
          return {
            status: 400,
            body: {
              success: false,
              error: "Google sign-in is currently unavailable. Please sign in with your email and password.",
            },
          };
        }
      }
    } catch {
      // Proceed and let the authorize endpoint handle connectivity issues
    }

    const { redirectTo } = (body || {}) as { redirectTo?: string };
    const reqOrigin = getHeader(headers, "origin").trim();
    const safeBase = reqOrigin && /^https?:\/\//i.test(reqOrigin) ? reqOrigin.replace(/\/+$/, "") : "";
    let finalRedirect = safeBase ? `${safeBase}/` : "";
    if (redirectTo && /^https?:\/\//i.test(redirectTo)) {
      try {
        const parsed = new URL(redirectTo);
        if (!safeBase || parsed.origin === new URL(safeBase).origin) {
          finalRedirect = `${parsed.origin}${parsed.pathname}`;
        }
      } catch {
        // Fallback to safeBase
      }
    }

    const params = new URLSearchParams({ provider: "google" });
    if (finalRedirect) {
      params.set("redirect_to", finalRedirect);
    }
    return {
      status: 200,
      body: {
        success: true,
        url: `${url}/auth/v1/authorize?${params.toString()}`,
      },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/auth/otp/send") {
    const { phone } = (body || {}) as { phone?: string };
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    if (!normalizedPhone) {
      return { status: 400, body: { error: "Please provide a valid 10-digit Indian mobile number." } };
    }
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return { status: 503, body: { error: "Authentication service is temporarily unavailable. Please try again later." } };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    try {
      const sbRes = await fetch(`${url}/auth/v1/otp`, {
        method: "POST",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizedPhone,
          channel: "sms",
          data: { full_name: String((body || {}).fullName || "").trim() },
        }),
      });
      const data: unknown = await sbRes.json().catch(() => ({}));
      if (!sbRes.ok) {
        const rawErr = getSupabaseErrorMessage(data).toLowerCase();
        const status = sbRes.status === 429 ? 429 : sbRes.status >= 500 ? 503 : 400;
        const message =
          sbRes.status === 429
            ? "Too many verification-code requests. Please wait a moment before trying again."
            : sbRes.status >= 500
            ? "Verification service is temporarily unavailable. Please try again later."
            : rawErr.includes("phone") && (rawErr.includes("disabled") || rawErr.includes("unsupported") || rawErr.includes("provider"))
            ? "Mobile OTP sign-in is currently unavailable. Please sign in with your email and password."
            : "Could not send a verification code right now. Please try signing in with email instead.";
        return { status, body: { error: message } };
      }
      return {
        status: 200,
        body: { success: true, phone: normalizedPhone, message: `Verification code sent to ${normalizedPhone}.` },
      };
    } catch (error) {
      console.error("Supabase phone OTP request failed:", error);
      return { status: 503, body: { error: "Unable to send a verification code right now. Please try again later." } };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/auth/otp/verify") {
    const { phone, otp, fullName } = (body || {}) as { phone?: string; otp?: string; fullName?: string };
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    const token = String(otp || "").trim();
    if (!normalizedPhone || !/^\d{4,8}$/.test(token)) {
      return { status: 400, body: { error: "Enter a valid Indian mobile number and verification code." } };
    }
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return { status: 503, body: { error: "Authentication service is temporarily unavailable. Please try again later." } };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    let authData: {
      user?: { id?: string; phone?: string; user_metadata?: { full_name?: string; name?: string } };
    };
    try {
      const sbRes = await fetch(`${url}/auth/v1/verify`, {
        method: "POST",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ type: "sms", phone: normalizedPhone, token }),
      });
      const data = (await sbRes.json().catch(() => ({}))) as typeof authData & Record<string, unknown>;
      if (!sbRes.ok || !data.user?.id) {
        const status = sbRes.status === 429 ? 429 : sbRes.status >= 500 ? 503 : 401;
        const message =
          sbRes.status === 429
            ? "Too many verification attempts. Wait before requesting another code."
            : sbRes.status >= 500
            ? "Verification service is temporarily unavailable. Please try again later."
            : "The verification code is invalid or expired.";
        return { status, body: { error: message } };
      }
      authData = data;
    } catch (error) {
      console.error("Supabase phone OTP verification failed:", error);
      return { status: 503, body: { error: "Unable to verify the code right now. Please try again later." } };
    }

    const cleanDigits = normalizedPhone.replace(/\D/g, "").slice(-10);
    const matchedSupplierByPhone = marketplaceDb
      .getSuppliers()
      .find((s) => s.phone.replace(/\D/g, "").slice(-10) === cleanDigits && cleanDigits.length === 10);
    const matchedRiderByPhone = marketplaceDb
      .getRiders()
      .find((r) => r.phone.replace(/\D/g, "").slice(-10) === cleanDigits && cleanDigits.length === 10);

    const detectedRole: UserRole = matchedSupplierByPhone
      ? "supplier"
      : matchedRiderByPhone
      ? "delivery"
      : "customer";

    const user = marketplaceDb.upsertAuthenticatedUser(
      {
        fullName:
          String(fullName || "").trim() ||
          authData.user?.user_metadata?.full_name ||
          authData.user?.user_metadata?.name ||
          matchedSupplierByPhone?.ownerName ||
          matchedRiderByPhone?.fullName ||
          "Omnibazaar Customer",
        phone: normalizedPhone,
        role: detectedRole,
      },
      env
    );
    const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
    const supplierProfile = supplierShops[0] || matchedSupplierByPhone || null;
    const riderProfile = marketplaceDb.getRiderByUserId(user.id) || matchedRiderByPhone || null;
    const finalRole: UserRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : user.role || "customer";
    const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: {
        success: true,
        user: { ...user, role: finalRole },
        supplierProfile,
        supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
        riderProfile,
      },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/auth/email/login") {
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return {
        status: 503,
        body: { success: false, error: "Sign-in is temporarily unavailable. Please try again shortly." },
      };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { email, password } = (body || {}) as { email?: string; password?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword) {
      return { status: 400, body: { success: false, error: "Email and password are required." } };
    }
    try {
      const sbRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
      });
      const data = (await sbRes.json().catch(() => ({}))) as {
        error_description?: string;
        error_code?: string;
        msg?: string;
        user?: { id?: string; email?: string; user_metadata?: { full_name?: string; name?: string } };
      };
      if (!sbRes.ok || !data.user?.email) {
        const rawErr = getSupabaseErrorMessage(data).toLowerCase();
        const status = sbRes.status === 429 ? 429 : sbRes.status >= 500 ? 503 : 401;
        const friendlyErr = sbRes.status === 429
          ? "Too many sign-in attempts. Please wait a moment before trying again."
          : sbRes.status >= 500
          ? "Authentication service is temporarily unavailable. Please try again later."
          : rawErr.includes("not confirmed") || rawErr.includes("email_not_confirmed")
          ? "Please confirm your email address first using the verification link sent to your inbox."
          : rawErr.includes("invalid login") || rawErr.includes("invalid_credentials")
          ? "Incorrect email or password. If you are new here, switch to Create Account."
          : getSupabaseErrorMessage(data) || "Incorrect email or password.";
        return { status, body: { success: false, error: friendlyErr } };
      }
      const verifiedEmail = data.user.email.trim().toLowerCase();
      const matchedSupplierByEmail = marketplaceDb
        .getSuppliers()
        .find((s) => (s.email || "").trim().toLowerCase() === verifiedEmail);
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: data.user.user_metadata?.full_name || data.user.user_metadata?.name || verifiedEmail.split("@")[0] || "Omnibazaar Member",
          email: verifiedEmail,
          role: matchedSupplierByEmail ? "supplier" : "customer",
        },
        env
      );
      const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
      const supplierProfile = supplierShops[0] || matchedSupplierByEmail || null;
      const riderProfile = marketplaceDb.getRiderByUserId(user.id) || null;
      const finalRole: UserRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : user.role || "customer";
      const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
      return {
        status: 200,
        headers: { "Set-Cookie": sessionCookie },
        body: {
          success: true,
          user: { ...user, role: finalRole },
          supplierProfile,
          supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
          riderProfile,
        },
      };
    } catch (error) {
      console.error("Supabase email sign-in request failed:", error);
      return { status: 503, body: { success: false, error: "Unable to connect to authentication service. Please try again later." } };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/auth/email/signup") {
    const { url, serviceKey } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return {
        status: 503,
        body: { success: false, error: "Account creation is temporarily unavailable. Please try again shortly." },
      };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { email, password, fullName } = (body || {}) as { email?: string; password?: string; fullName?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const cleanFullName = String(fullName || "").trim() || cleanEmail.split("@")[0] || "Omnibazaar Customer";
    if (!cleanEmail || !cleanEmail.includes("@") || cleanPassword.length < 6) {
      return { status: 400, body: { success: false, error: "Enter a valid email and a password of at least 6 characters." } };
    }
    const configuredOwnerEmail = getConfiguredOwnerEmail(env);
    if (configuredOwnerEmail && cleanEmail === configuredOwnerEmail) {
      return { status: 403, body: { success: false, error: "This email address cannot be registered here." } };
    }
    try {
      const sbRes = await fetch(`${url}/auth/v1/signup`, {
        method: "POST",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          password: cleanPassword,
          data: { full_name: cleanFullName },
        }),
      });
      let data = (await sbRes.json().catch(() => ({}))) as {
        error_description?: string;
        msg?: string;
        access_token?: string;
        user?: { id?: string; email?: string; email_confirmed_at?: string | null; identities?: unknown[] };
        email?: string;
        email_confirmed_at?: string | null;
      };
      if (!sbRes.ok) {
        const rawErr = getSupabaseErrorMessage(data).toLowerCase();
        // If Supabase's built-in email confirmation rate limit (429) blocks signup,
        // fall back cleanly to creating the account via the server-side Admin Auth API.
        if ((sbRes.status === 429 || rawErr.includes("rate limit")) && serviceKey) {
          const adminRes = await fetch(`${url}/auth/v1/admin/users`, {
            method: "POST",
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: cleanEmail,
              password: cleanPassword,
              email_confirm: true,
              user_metadata: { full_name: cleanFullName },
            }),
          });
          const adminData = (await adminRes.json().catch(() => ({}))) as {
            id?: string;
            email?: string;
            email_confirmed_at?: string | null;
            error_description?: string;
            msg?: string;
          };
          if (!adminRes.ok) {
            const adminErr = getSupabaseErrorMessage(adminData).toLowerCase();
            if (adminRes.status === 422 || adminErr.includes("already")) {
              return { status: 409, body: { success: false, error: "An account with this email already exists. Please sign in instead." } };
            }
            return { status: 503, body: { success: false, error: "Unable to create account right now. Please try again shortly." } };
          }
          data = {
            user: {
              id: adminData.id,
              email: adminData.email || cleanEmail,
              email_confirmed_at: adminData.email_confirmed_at || new Date().toISOString(),
            },
            email: adminData.email || cleanEmail,
            email_confirmed_at: adminData.email_confirmed_at || new Date().toISOString(),
          };
        } else {
          const status = sbRes.status === 429 ? 429 : sbRes.status >= 500 ? 503 : 400;
          const error = sbRes.status >= 500
            ? "Account service is temporarily unavailable. Please try again later."
            : sbRes.status === 429
            ? "Too many account requests. Please wait a moment before trying again."
            : getSupabaseErrorMessage(data) || "Could not create account.";
          return { status, body: { success: false, error } };
        }
      }
      // Supabase returns empty identities when the email is already registered with confirmation enabled
      if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
        return { status: 409, body: { success: false, error: "An account with this email already exists. Please sign in instead." } };
      }
      // If Supabase requires email confirmation before first login, do NOT create a premature session
      if (!data.access_token && !data.user?.email_confirmed_at && !data.email_confirmed_at) {
        return {
          status: 200,
          body: {
            success: true,
            confirmationRequired: true,
            message: "Account created! Please check your email inbox and click the verification link before signing in.",
          },
        };
      }
      const userEmail = String(data.user?.email || data.email || cleanEmail).trim().toLowerCase();
      const matchedSupplierByEmail = marketplaceDb
        .getSuppliers()
        .find((s) => (s.email || "").trim().toLowerCase() === userEmail);
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: String(fullName || "").trim() || userEmail.split("@")[0] || "Omnibazaar Customer",
          email: userEmail,
          role: matchedSupplierByEmail ? "supplier" : "customer",
        },
        env
      );
      const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
      const supplierProfile = supplierShops[0] || matchedSupplierByEmail || null;
      const riderProfile = marketplaceDb.getRiderByUserId(user.id) || null;
      const finalRole: UserRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : "customer";
      const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
      return {
        status: 200,
        headers: { "Set-Cookie": sessionCookie },
        body: {
          success: true,
          user: { ...user, role: finalRole },
          supplierProfile,
          supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
          riderProfile,
        },
      };
    } catch {
      return { status: 500, body: { success: false, error: "Unable to create account right now. Please try again." } };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/auth/session") {
    const authHeader = getHeader(headers, "authorization");
    const accessToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
    if (!accessToken) {
      return { status: 401, body: { success: false, error: "Authentication token required." } };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!url || !apiKey) {
      return { status: 503, body: { success: false, error: "Authentication service is temporarily unavailable." } };
    }
    const sbRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${accessToken}` },
    });
    if (!sbRes.ok) {
      return { status: 401, body: { success: false, error: "Invalid authentication token." } };
    }
    const decoded = (await sbRes.json()) as {
      email?: string;
      user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
    };
    const { fullName, phone, avatarUrl } = (body || {}) as {
      fullName?: string;
      phone?: string;
      avatarUrl?: string;
    };
    const emailLower = String(decoded.email || "").trim().toLowerCase();
    const matchedSupplierByEmail = emailLower
      ? marketplaceDb.getSuppliers().find((s) => (s.email || "").trim().toLowerCase() === emailLower)
      : undefined;
    const user = marketplaceDb.upsertAuthenticatedUser(
      {
        fullName: fullName || decoded.user_metadata?.full_name || decoded.user_metadata?.name || "Omnibazaar User",
        email: decoded.email || undefined,
        phone,
        avatarUrl: avatarUrl || decoded.user_metadata?.avatar_url,
        role: matchedSupplierByEmail ? "supplier" : "customer",
      },
      env
    );
    const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
    const supplierProfile = supplierShops[0] || matchedSupplierByEmail || null;
    const riderProfile = marketplaceDb.getRiderByUserId(user.id) || null;
    const finalRole: UserRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : user.role || "customer";
    const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: {
        success: true,
        user: { ...user, role: finalRole },
        supplierProfile,
        supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
        riderProfile,
      },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/owner/login") {
    const ownerEmail = getConfiguredOwnerEmail(env);
    const { url } = getSupabaseConfig(env);
    const apiKey = getSupabaseAuthKey(env);
    if (!ownerEmail) {
      return { status: 503, body: { authorized: false, error: "Owner sign-in is not configured for this deployment." } };
    }
    if (!url || !apiKey) {
      return { status: 503, body: { authorized: false, error: "Authentication service is temporarily unavailable." } };
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { email, password } = (body || {}) as { email?: string; password?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword || cleanEmail !== ownerEmail) {
      return unauthorizedResponse();
    }
    try {
      const sbRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
      });
      if (!sbRes.ok) {
        if (sbRes.status === 429) {
          return { status: 429, body: { authorized: false, error: "Too many sign-in attempts. Wait before trying again." } };
        }
        if (sbRes.status >= 500) {
          return { status: 503, body: { authorized: false, error: "Authentication service is temporarily unavailable. Please try again later." } };
        }
        return unauthorizedResponse();
      }
      const data = (await sbRes.json()) as {
        user?: {
          id?: string;
          email?: string;
          email_confirmed_at?: string | null;
          user_metadata?: { full_name?: string; name?: string };
        };
      };
      const sbUser = data.user;
      const verifiedEmail = String(sbUser?.email || "").trim().toLowerCase();
      if (!sbUser?.id || verifiedEmail !== ownerEmail || !sbUser.email_confirmed_at) {
        return unauthorizedResponse();
      }
      const ownerPayload = {
        uid: sbUser.id,
        email: verifiedEmail,
        name: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || "Marketplace Owner",
      };
      const ownerCookie = await createOwnerSessionCookieHeader(ownerPayload, headers, env);
      return {
        status: 200,
        headers: { "Set-Cookie": ownerCookie },
        body: {
          authorized: true,
          user: {
            id: ownerPayload.uid,
            role: "admin",
            phone: "",
            fullName: ownerPayload.name,
            email: ownerPayload.email,
            createdAt: new Date().toISOString(),
            status: "active",
          },
        },
      };
    } catch (error) {
      console.error("Supabase owner sign-in request failed:", error);
      return { status: 503, body: { authorized: false, error: "Unable to connect to authentication service. Please try again later." } };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/owner/logout") {
    return {
      status: 200,
      headers: { "Set-Cookie": clearOwnerSessionCookieHeader(headers) },
      body: { success: true },
    };
  }

  if (upperMethod === "POST" && pathname === "/api/owner/verify") {
    const verification = await verifyOwnerRequest(headers, env);
    if (!verification.authorized || !verification.email) {
      return {
        ...unauthorizedResponse(),
        headers: { "Set-Cookie": clearOwnerSessionCookieHeader(headers) },
      };
    }
    return {
      status: 200,
      body: {
        authorized: true,
        user: {
          id: verification.uid || "usr-owner-admin",
          role: "admin",
          phone: "",
          fullName: verification.name || "Marketplace Owner",
          email: verification.email,
          createdAt: new Date().toISOString(),
          status: "active",
        },
      },
    };
  }

  // --- Onboarding Registrations & Multi-Shop Supplier Activation ---
  if (upperMethod === "POST" && pathname === "/api/suppliers/register") {
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const b = body || {};
    if (!b.shopName || !b.ownerName || !b.phone || !b.address || !b.city || !b.pinCode) {
      return { status: 400, body: { error: "Shop name, owner, phone, address, city, and PIN are required." } };
    }

    const paymentId = typeof b.onboardingPaymentId === "string" ? b.onboardingPaymentId.trim() : "";
    if (!paymentId) {
      return { status: 400, body: { error: "Verified onboarding payment is required before creating a shop." } };
    }

    const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
    const razorpayConfigured = Boolean(keySecret && !keySecret.includes("YourSecretKeyHere"));
    if (razorpayConfigured) {
      if (!b.razorpayOrderId || !b.razorpaySignature) {
        return { status: 400, body: { error: "Payment signature verification required." } };
      }
      const expected = await hmacSha256Hex(keySecret, `${b.razorpayOrderId}|${paymentId}`);
      if (expected !== b.razorpaySignature) {
        return { status: 400, body: { error: "Invalid Razorpay payment signature." } };
      }
    }

    const supplier = marketplaceDb.registerSupplier(
      {
        userId: b.userId,
        shopName: b.shopName,
        ownerName: b.ownerName,
        phone: b.phone,
        email: b.email,
        address: b.address,
        city: b.city,
        state: b.state || "Telangana",
        pinCode: b.pinCode,
        fssaiNumber: b.fssaiNumber || "PENDING-VERIFICATION",
        gstinNumber: b.gstinNumber || "PENDING-VERIFICATION",
        tradeLicenseNumber: b.tradeLicenseNumber || "PENDING-VERIFICATION",
        deliveryRadiusKm: Number(b.deliveryRadiusKm) || 5,
        bannerUrl: b.bannerUrl,
        categories: Array.isArray(b.categories) ? b.categories : undefined,
        onboardingPaid: true,
        onboardingPaymentId: paymentId,
        onboardingFeePaid: Number(b.onboardingFeePaid) || 499,
      },
      env
    );
    broadcast("store:status", { supplierId: supplier.id, isOpen: supplier.isOpen });
    const sessionCookie = await createSessionCookieHeader(supplier.userId, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: { success: true, supplier },
    };
  }

  if (upperMethod === "GET" && pathname === "/api/supplier/shops") {
    const userIdParam = searchParams.get("userId");
    const supplierIdParam = searchParams.get("supplierId");
    let targetUserId = userIdParam || "";
    if (!targetUserId && supplierIdParam) {
      targetUserId = marketplaceDb.getSupplierById(supplierIdParam)?.userId || "";
    }
    const shops = targetUserId ? marketplaceDb.getSuppliersByUserId(targetUserId) : marketplaceDb.getSuppliers();
    return { status: 200, body: { shops } };
  }

  if (upperMethod === "POST" && pathname === "/api/supplier/shops") {
    const b = body || {};
    const shopName = typeof b.shopName === "string" ? b.shopName.trim() : "";
    if (!shopName) {
      return { status: 400, body: { error: "Shop name is required." } };
    }
    const existingRef =
      (b.parentSupplierId ? marketplaceDb.getSupplierById(b.parentSupplierId) : undefined) ||
      marketplaceDb.getSuppliers()[0];
    const ownerUserId = b.userId || existingRef?.userId || "usr-supp-1";

    const paymentId = typeof b.onboardingPaymentId === "string" ? b.onboardingPaymentId.trim() : "";
    if (paymentId) {
      const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
      const razorpayConfigured = Boolean(keySecret && !keySecret.includes("YourSecretKeyHere"));
      if (razorpayConfigured) {
        if (!b.razorpayOrderId || !b.razorpaySignature) {
          return { status: 400, body: { error: "Payment signature verification required." } };
        }
        const expected = await hmacSha256Hex(keySecret, `${b.razorpayOrderId}|${paymentId}`);
        if (expected !== b.razorpaySignature) {
          return { status: 400, body: { error: "Invalid Razorpay payment signature." } };
        }
      }
    }

    const created = marketplaceDb.registerSupplier(
      {
        userId: ownerUserId,
        shopName,
        ownerName: b.ownerName || existingRef?.ownerName || "Partner Owner",
        phone: b.phone || existingRef?.phone || "+91 98480 00000",
        email: b.email || existingRef?.email,
        address: typeof b.address === "string" && b.address.trim() ? b.address.trim() : existingRef?.address || "Local Partner Hub",
        city: typeof b.city === "string" && b.city.trim() ? b.city.trim() : existingRef?.city || "Hyderabad",
        state: typeof b.state === "string" && b.state.trim() ? b.state.trim() : existingRef?.state || "Telangana",
        pinCode: typeof b.pinCode === "string" && b.pinCode.trim() ? b.pinCode.trim() : existingRef?.pinCode || "500081",
        fssaiNumber: b.fssaiNumber || existingRef?.fssaiNumber || "PENDING-VERIFICATION",
        gstinNumber: b.gstinNumber || existingRef?.gstinNumber || "PENDING-VERIFICATION",
        tradeLicenseNumber: b.tradeLicenseNumber || existingRef?.tradeLicenseNumber || "PENDING-VERIFICATION",
        deliveryRadiusKm: Number(b.deliveryRadiusKm) || existingRef?.deliveryRadiusKm || 5,
        bannerUrl: b.bannerUrl || existingRef?.bannerUrl,
        categories: Array.isArray(b.categories) ? b.categories : existingRef?.categories,
        onboardingPaid: Boolean(paymentId),
        onboardingPaymentId: paymentId || undefined,
        onboardingFeePaid: paymentId ? Number(b.onboardingFeePaid) || 499 : 0,
      },
      env
    );
    broadcast("catalog:updated", { type: "supplier", id: created.id });
    return { status: 200, body: { success: true, supplier: created } };
  }

  if (upperMethod === "DELETE" && pathname.startsWith("/api/supplier/shops/")) {
    const id = pathname.replace("/api/supplier/shops/", "");
    const existing = marketplaceDb.getSupplierById(id);
    if (!existing) return { status: 404, body: { error: "Shop not found." } };
    const reqUserId = searchParams.get("userId") || (typeof body?.userId === "string" ? body.userId : "");
    if (reqUserId && existing.userId !== reqUserId) {
      return { status: 403, body: { error: "You do not have permission to remove another supplier's shop." } };
    }
    const ok = marketplaceDb.deleteSupplier(id, env, true);
    broadcast("catalog:updated", { type: "supplier_deleted", id });
    return { status: 200, body: { success: ok, removedId: id, removedName: existing.shopName } };
  }

  if (upperMethod === "PATCH" && pathname.startsWith("/api/supplier/shops/")) {
    const id = pathname.replace("/api/supplier/shops/", "");
    const b = body || {};
    const existing = marketplaceDb.getSupplierById(id);
    if (!existing) return { status: 404, body: { error: "Shop not found." } };
    if (b.userId && existing.userId !== b.userId) {
      return { status: 403, body: { error: "You do not have permission to edit another supplier's shop." } };
    }
    const updated = marketplaceDb.updateSupplier(
      {
        id,
        ...(typeof b.shopName === "string" && b.shopName.trim() ? { shopName: b.shopName.trim() } : {}),
        ...(typeof b.address === "string" && b.address.trim() ? { address: b.address.trim() } : {}),
        ...(typeof b.city === "string" && b.city.trim() ? { city: b.city.trim() } : {}),
        ...(typeof b.pinCode === "string" && b.pinCode.trim() ? { pinCode: b.pinCode.trim() } : {}),
        ...(b.deliveryRadiusKm !== undefined ? { deliveryRadiusKm: Number(b.deliveryRadiusKm) || 5 } : {}),
        ...(Array.isArray(b.categories) ? { categories: b.categories } : {}),
        ...(b.bannerUrl !== undefined ? { bannerUrl: b.bannerUrl } : {}),
        ...(b.isOpen !== undefined ? { isOpen: Boolean(b.isOpen) } : {}),
      },
      env
    );
    broadcast("catalog:updated", { type: "supplier", id });
    return { status: 200, body: { success: true, supplier: updated } };
  }

  if (upperMethod === "POST" && pathname === "/api/riders/register") {
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const b = body || {};
    const vehicleType =
      b.vehicleType === "bike" || b.vehicleType === "bicycle" ? b.vehicleType : "ev_scooter";
    const validation = validateRiderDocuments({
      fullName: b.fullName,
      phone: b.phone,
      vehicleType,
      vehicleNumber: b.vehicleNumber,
      drivingLicense: b.drivingLicense,
      aadhaarNumber: b.aadhaarNumber,
    });
    if (!validation.valid) {
      return {
        status: 400,
        body: {
          error: validation.issues.join(" "),
          issues: validation.issues,
        },
      };
    }
    const createdRider = marketplaceDb.registerRider(
      {
        userId: b.userId,
        fullName: String(b.fullName).trim(),
        phone: String(b.phone).trim(),
        email: b.email,
        vehicleType,
        vehicleNumber: validation.normalizedVehicle,
        drivingLicense: validation.normalizedDl,
        aadhaarNumber: validation.maskedAadhaar,
      },
      env
    );
    const govSummary = await runGovernmentVerification(
      {
        fullName: createdRider.fullName,
        phone: createdRider.phone,
        vehicleType: createdRider.vehicleType,
        vehicleNumber: createdRider.vehicleNumber,
        drivingLicense: createdRider.drivingLicense,
        aadhaarNumber: createdRider.aadhaarNumber,
        dob: typeof b.dob === "string" && b.dob.trim() ? b.dob.trim() : undefined,
      },
      env
    );
    const rider =
      marketplaceDb.applyGovVerificationResult(createdRider.id, govSummary, env) || createdRider;
    broadcast("catalog:updated", { type: "rider", id: rider.id });
    const sessionCookie = await createSessionCookieHeader(rider.userId, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: { success: true, rider, govVerification: govSummary },
    };
  }

  // --- Addresses & Service Areas ---
  if (upperMethod === "GET" && pathname === "/api/customer/addresses") {
    const userId = searchParams.get("userId") || "usr-cust-1";
    return { status: 200, body: marketplaceDb.getAddresses(userId) };
  }

  if (upperMethod === "POST" && pathname === "/api/customer/addresses") {
    const address = body || {};
    if (!address.addressLine1 || !address.city || !address.pinCode) {
      return { status: 400, body: { error: "Address line, city, and PIN code are required." } };
    }
    const created = marketplaceDb.addAddress(
      {
        userId: address.userId || "usr-cust-1",
        label: address.label || "Home",
        recipientName: address.recipientName || "Aarav Sharma",
        phone: address.phone || "+91 98765 43210",
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 || "",
        landmark: address.landmark || "",
        city: address.city,
        state: address.state || "Telangana",
        pinCode: address.pinCode,
        lat: Number(address.lat) || 17.4475,
        lng: Number(address.lng) || 78.3912,
        isDefault: Boolean(address.isDefault),
      },
      env
    );
    return { status: 200, body: created };
  }

  if (upperMethod === "GET" && pathname === "/api/customer/favorites") {
    const userId = searchParams.get("userId") || "usr-cust-1";
    return { status: 200, body: marketplaceDb.getFavorites(userId) };
  }

  if (upperMethod === "POST" && pathname === "/api/customer/favorites/toggle") {
    const { userId, kind, targetId } = body || {};
    if ((kind !== "product" && kind !== "supplier") || !targetId) {
      return { status: 400, body: { error: "Valid favorite kind ('product' | 'supplier') and targetId are required." } };
    }
    const updated = marketplaceDb.toggleFavorite(userId || "usr-cust-1", kind, String(targetId), env);
    return { status: 200, body: updated };
  }

  if (upperMethod === "GET" && pathname === "/api/service-areas") {
    return { status: 200, body: marketplaceDb.getServiceAreas() };
  }

  // --- Suppliers ---
  if (upperMethod === "GET" && pathname === "/api/suppliers") {
    return { status: 200, body: marketplaceDb.getSuppliers() };
  }

  if (upperMethod === "GET" && pathname === "/api/suppliers/nearby") {
    const lat = Number(searchParams.get("lat")) || 17.4475;
    const lng = Number(searchParams.get("lng")) || 78.3912;
    return { status: 200, body: marketplaceDb.getNearbySuppliers(lat, lng) };
  }

  if (upperMethod === "GET" && pathname.startsWith("/api/suppliers/")) {
    const id = pathname.replace("/api/suppliers/", "");
    const supplier = marketplaceDb.getSupplierById(id);
    if (!supplier) return { status: 404, body: { error: "Supplier not found." } };
    return { status: 200, body: supplier };
  }

  // --- Categories (Public GET; Protected POST/PUT/DELETE) ---
  if (upperMethod === "GET" && pathname === "/api/categories") {
    return { status: 200, body: marketplaceDb.getCategories() };
  }

  if (upperMethod === "POST" && pathname === "/api/categories") {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    if (!body?.name) return { status: 400, body: { error: "Category name is required." } };
    const saved = marketplaceDb.saveCategory(body, env);
    broadcast("catalog:updated", { type: "category", id: saved.id });
    return { status: 200, body: saved };
  }

  if (upperMethod === "PUT" && pathname.startsWith("/api/categories/")) {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    const id = pathname.replace("/api/categories/", "");
    if (!body?.name) return { status: 400, body: { error: "Category name is required." } };
    const saved = marketplaceDb.saveCategory({ ...body, id }, env);
    broadcast("catalog:updated", { type: "category", id: saved.id });
    return { status: 200, body: saved };
  }

  if (upperMethod === "DELETE" && pathname.startsWith("/api/categories/")) {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    const id = pathname.replace("/api/categories/", "");
    const ok = marketplaceDb.deleteCategory(id, env);
    broadcast("catalog:updated", { type: "category", id });
    return { status: 200, body: { success: ok } };
  }

  // --- Products (Public & Supplier) ---
  if (upperMethod === "GET" && pathname === "/api/products") {
    const products = marketplaceDb.getProducts({
      categoryId: searchParams.get("categoryId") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      search: searchParams.get("search") || undefined,
      isActiveOnly: searchParams.get("activeOnly") === "true",
    });
    return { status: 200, body: products };
  }

  if (upperMethod === "GET" && pathname.startsWith("/api/products/")) {
    const id = pathname.replace("/api/products/", "");
    const product = marketplaceDb.getProductById(id);
    if (!product) return { status: 404, body: { error: "Product not found." } };
    return { status: 200, body: product };
  }

  if (upperMethod === "POST" && pathname === "/api/supplier/products") {
    const prodData = body || {};
    if (!prodData.name || !prodData.price) {
      return { status: 400, body: { error: "Product name and price are required." } };
    }
    const saved = marketplaceDb.saveProduct(prodData, env);
    broadcast("stock:updated", {
      productId: saved.id,
      availableStock: saved.availableStock,
      isActive: saved.isActive,
    });
    broadcast("catalog:updated", { type: "product", id: saved.id });
    return { status: 200, body: saved };
  }

  if (upperMethod === "DELETE" && pathname.startsWith("/api/supplier/products/")) {
    const id = pathname.replace("/api/supplier/products/", "");
    const ok = marketplaceDb.deleteProduct(id, env);
    broadcast("catalog:updated", { type: "product", id });
    return { status: 200, body: { success: ok } };
  }

  const toggleStockMatch = pathname.match(/^\/api\/supplier\/products\/([^/]+)\/toggle-stock$/);
  if (upperMethod === "PATCH" && toggleStockMatch) {
    const prod = marketplaceDb.getProductById(toggleStockMatch[1]);
    if (!prod) return { status: 404, body: { error: "Product not found." } };
    const { isActive, availableStock } = body || {};
    if (isActive !== undefined) prod.isActive = Boolean(isActive);
    if (availableStock !== undefined) prod.availableStock = Number(availableStock);
    marketplaceDb.save(env);
    broadcast("stock:updated", {
      productId: prod.id,
      availableStock: prod.availableStock,
      isActive: prod.isActive,
    });
    return { status: 200, body: prod };
  }

  if (upperMethod === "PATCH" && pathname === "/api/supplier/store-status") {
    const { supplierId, isOpen } = body || {};
    const supp = marketplaceDb.updateSupplier({ id: supplierId, isOpen: Boolean(isOpen) }, env);
    if (!supp) return { status: 404, body: { error: "Supplier not found." } };
    broadcast("store:status", { supplierId, isOpen: Boolean(isOpen) });
    return { status: 200, body: supp };
  }

  // --- Orders & Checkout ---
  if (upperMethod === "GET" && pathname === "/api/orders") {
    const orders = marketplaceDb.getOrders({
      userId: searchParams.get("userId") || undefined,
      supplierId: searchParams.get("supplierId") || undefined,
      deliveryPartnerId: searchParams.get("riderId") || undefined,
    });
    return { status: 200, body: orders };
  }

  if (upperMethod === "GET" && pathname.startsWith("/api/orders/")) {
    const id = pathname.replace("/api/orders/", "");
    const order = marketplaceDb.getOrderById(id);
    if (!order) return { status: 404, body: { error: "Order not found." } };
    return { status: 200, body: order };
  }

  if (upperMethod === "POST" && pathname === "/api/orders/checkout") {
    const { userId, customerName, customerPhone, supplierId, deliveryAddress, items, paymentMethod } = body || {};
    if (!items || items.length === 0) return { status: 400, body: { error: "Cart is empty." } };
    if (!deliveryAddress) return { status: 400, body: { error: "Delivery address is required." } };

    const mockRazorpayPaymentId = `pay_rzp_${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    const result = marketplaceDb.createPrepaidOrder(
      {
        userId: userId || "usr-cust-1",
        customerName: customerName || "Aarav Sharma",
        customerPhone: customerPhone || "+91 98765 43210",
        supplierId,
        deliveryAddress,
        items,
        paymentMethod: paymentMethod || "upi",
        razorpayPaymentId: mockRazorpayPaymentId,
      },
      env
    );

    if (result.error || !result.order) {
      return { status: 400, body: { error: result.error || "Order creation failed" } };
    }

    broadcast("order:created", { order: result.order });
    for (const item of items) {
      const prod = marketplaceDb.getProductById(item.productId);
      if (prod) {
        broadcast("stock:updated", {
          productId: prod.id,
          availableStock: prod.availableStock,
          isActive: prod.isActive,
        });
      }
    }

    return {
      status: 200,
      body: {
        success: true,
        order: result.order,
        razorpayPaymentId: mockRazorpayPaymentId,
        message: "Prepaid payment verified. Order dispatched in real-time to supplier.",
      },
    };
  }

  const supplierOrderMatch = pathname.match(/^\/api\/supplier\/orders\/([^/]+)\/action$/);
  if (upperMethod === "POST" && supplierOrderMatch) {
    const { action, reason } = body || {};
    const result = marketplaceDb.handleSupplierOrderAction(supplierOrderMatch[1], action, reason, env);
    if (result.error || !result.order) {
      return { status: 400, body: { error: result.error || "Action failed" } };
    }
    broadcast("order:updated", { order: result.order });
    if (action === "cancel_after_accept") {
      const penalties = marketplaceDb.getSupplierPenalties(result.order.supplierId);
      const latest = penalties[penalties.length - 1];
      if (latest) broadcast("penalty:created", { penalty: latest });
    }
    return { status: 200, body: { success: true, order: result.order } };
  }

  if (upperMethod === "GET" && pathname === "/api/supplier/penalties") {
    const supplierId = searchParams.get("supplierId") || undefined;
    return { status: 200, body: marketplaceDb.getSupplierPenalties(supplierId) };
  }

  const penaltyDisputeMatch = pathname.match(/^\/api\/supplier\/penalties\/([^/]+)\/dispute$/);
  if (upperMethod === "POST" && penaltyDisputeMatch) {
    const { reason } = body || {};
    if (!reason) return { status: 400, body: { error: "Please enter dispute reason." } };
    const result = marketplaceDb.disputePenalty(penaltyDisputeMatch[1], reason, env);
    if (result.error) return { status: 400, body: { error: result.error } };
    broadcast("penalty:updated", { penalty: result.penalty });
    return { status: 200, body: result };
  }

  // --- Delivery Partner Workflows ---
  if (upperMethod === "GET" && pathname === "/api/rider/active-job") {
    const riderId = searchParams.get("riderId") || "rider-101";
    const rider = marketplaceDb.getRiderById(riderId);
    if (!rider) return { status: 404, body: { error: "Rider not found." } };
    const activeOrder = rider.activeOrderId ? marketplaceDb.getOrderById(rider.activeOrderId) || null : null;
    return { status: 200, body: { rider, activeOrder } };
  }

  if (upperMethod === "PATCH" && pathname === "/api/rider/toggle-status") {
    const { riderId, isOnline } = body || {};
    const existing = marketplaceDb.getRiderById(String(riderId || ""));
    if (!existing) return { status: 404, body: { error: "Rider not found." } };
    const sessionUid = await readVerifiedSessionUserId(headers, env);
    if (sessionUid && sessionUid !== existing.userId) {
      return { status: 403, body: { error: "You can only update your own duty status." } };
    }
    const wantOnline = Boolean(isOnline);
    const effectiveStatus = getEffectiveRiderStatus(existing);
    if (wantOnline && (!existing.isVerified || effectiveStatus !== "approved")) {
      const reason =
        effectiveStatus === "rejected"
          ? existing.verificationNotes
            ? `Your account was rejected: ${existing.verificationNotes}. Please fix and resubmit your details.`
            : "Your account was rejected. Please fix and resubmit your details for Omnibazaar review."
          : "Your delivery partner account is pending Omnibazaar verification. You can go online once approved.";
      return { status: 403, body: { error: reason, verificationStatus: effectiveStatus } };
    }
    const rider = marketplaceDb.updateRider({ id: existing.id, isOnline: wantOnline }, env);
    if (!rider) return { status: 404, body: { error: "Rider not found." } };
    return { status: 200, body: rider };
  }

  if (upperMethod === "PATCH" && pathname === "/api/rider/resubmit") {
    const b = body || {};
    const existing = marketplaceDb.getRiderById(String(b.riderId || ""));
    if (!existing) return { status: 404, body: { error: "Rider not found." } };
    const sessionUid = await readVerifiedSessionUserId(headers, env);
    if (!sessionUid) {
      return { status: 401, body: { error: "Please sign in as this delivery partner to resubmit details." } };
    }
    if (existing.userId !== sessionUid) {
      return { status: 403, body: { error: "You can only update your own delivery partner profile." } };
    }
    const vehicleType =
      b.vehicleType === "bike" || b.vehicleType === "bicycle" ? b.vehicleType : existing.vehicleType;
    const validation = validateRiderDocuments({
      fullName: b.fullName || existing.fullName,
      phone: b.phone || existing.phone,
      vehicleType,
      vehicleNumber: b.vehicleNumber,
      drivingLicense: b.drivingLicense,
      aadhaarNumber: b.aadhaarNumber,
    });
    if (!validation.valid) {
      return {
        status: 400,
        body: {
          error: validation.issues.join(" "),
          issues: validation.issues,
        },
      };
    }
    const resubmittedRider = marketplaceDb.resubmitRiderDetails(
      existing.id,
      {
        fullName: b.fullName || existing.fullName,
        phone: b.phone || existing.phone,
        vehicleType,
        vehicleNumber: validation.normalizedVehicle,
        drivingLicense: validation.normalizedDl,
        aadhaarNumber: validation.maskedAadhaar,
      },
      env
    );
    if (!resubmittedRider) return { status: 404, body: { error: "Rider not found." } };
    const govSummary = await runGovernmentVerification(
      {
        fullName: resubmittedRider.fullName,
        phone: resubmittedRider.phone,
        vehicleType: resubmittedRider.vehicleType,
        vehicleNumber: resubmittedRider.vehicleNumber,
        drivingLicense: resubmittedRider.drivingLicense,
        aadhaarNumber: resubmittedRider.aadhaarNumber,
        dob: typeof b.dob === "string" && b.dob.trim() ? b.dob.trim() : undefined,
      },
      env
    );
    const updated =
      marketplaceDb.applyGovVerificationResult(resubmittedRider.id, govSummary, env) ||
      resubmittedRider;
    broadcast("catalog:updated", { type: "rider", id: updated.id });
    return { status: 200, body: { success: true, rider: updated, govVerification: govSummary } };
  }

  const riderOrderMatch = pathname.match(/^\/api\/rider\/orders\/([^/]+)\/action$/);
  if (upperMethod === "POST" && riderOrderMatch) {
    const { action, otpInput, stopId } = body || {};
    const result = marketplaceDb.handleRiderOrderAction(
      riderOrderMatch[1],
      action,
      otpInput,
      env,
      typeof stopId === "string" ? stopId : undefined
    );
    if (result.error || !result.order) {
      return { status: 400, body: { error: result.error || "Action failed" } };
    }
    broadcast("order:updated", { order: result.order });
    return { status: 200, body: { success: true, order: result.order } };
  }

  if (upperMethod === "GET" && pathname === "/api/rider/earnings") {
    const riderId = searchParams.get("riderId") || "rider-101";
    return { status: 200, body: marketplaceDb.getRiderEarnings(riderId) };
  }

  // --- Customer Complaints ---
  if (upperMethod === "GET" && pathname === "/api/complaints") {
    const userId = searchParams.get("userId") || undefined;
    return { status: 200, body: marketplaceDb.getComplaints(userId) };
  }

  if (upperMethod === "POST" && pathname === "/api/complaints") {
    const complaint = marketplaceDb.createComplaint(body, env);
    broadcast("complaint:updated", { complaint });
    return { status: 200, body: complaint };
  }

  // --- Protected Owner Admin Routes (Full Access Across All Tables & Templates) ---
  if (pathname.startsWith("/api/admin/")) {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();

    if (upperMethod === "GET" && pathname === "/api/admin/metrics") {
      return { status: 200, body: marketplaceDb.getAdminMetrics() };
    }

    if (upperMethod === "GET" && pathname === "/api/admin/tables") {
      return { status: 200, body: marketplaceDb.getFullTablesSnapshot() };
    }

    // Storefront Templates & Images
    if (upperMethod === "PUT" && pathname === "/api/admin/storefront") {
      const updated = marketplaceDb.updateStorefront(body || {}, env);
      broadcast("storefront:updated", updated);
      return { status: 200, body: updated };
    }

    if (upperMethod === "POST" && pathname === "/api/admin/templates/slides") {
      const saved = marketplaceDb.saveHeroSlide(body || {}, env);
      broadcast("storefront:updated", marketplaceDb.getStorefront());
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/templates/slides/")) {
      const id = pathname.replace("/api/admin/templates/slides/", "");
      const saved = marketplaceDb.saveHeroSlide({ ...(body || {}), id }, env);
      broadcast("storefront:updated", marketplaceDb.getStorefront());
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/templates/slides/")) {
      const id = pathname.replace("/api/admin/templates/slides/", "");
      const ok = marketplaceDb.deleteHeroSlide(id, env);
      broadcast("storefront:updated", marketplaceDb.getStorefront());
      return { status: 200, body: { success: ok } };
    }

    if (upperMethod === "POST" && pathname === "/api/admin/templates/reset") {
      const reset = marketplaceDb.resetStorefront(env);
      broadcast("storefront:updated", reset);
      return { status: 200, body: reset };
    }

    // Products Full CRUD
    if (upperMethod === "POST" && pathname === "/api/admin/products") {
      if (!body?.name || body?.price === undefined) {
        return { status: 400, body: { error: "Product name and price are required." } };
      }
      const saved = marketplaceDb.saveProduct(body, env);
      broadcast("stock:updated", {
        productId: saved.id,
        availableStock: saved.availableStock,
        isActive: saved.isActive,
      });
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/products/")) {
      const id = pathname.replace("/api/admin/products/", "");
      const saved = marketplaceDb.saveProduct({ ...(body || {}), id }, env);
      broadcast("stock:updated", {
        productId: saved.id,
        availableStock: saved.availableStock,
        isActive: saved.isActive,
      });
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/products/")) {
      const id = pathname.replace("/api/admin/products/", "");
      const ok = marketplaceDb.deleteProduct(id, env);
      broadcast("catalog:updated", { type: "product", id });
      return { status: 200, body: { success: ok } };
    }

    // Suppliers Full CRUD
    if (upperMethod === "POST" && pathname === "/api/admin/suppliers") {
      const saved = marketplaceDb.saveSupplierAdmin(body || {}, env);
      broadcast("store:status", { supplierId: saved.id, isOpen: saved.isOpen });
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/suppliers/")) {
      const id = pathname.replace("/api/admin/suppliers/", "");
      const saved = marketplaceDb.saveSupplierAdmin({ ...(body || {}), id }, env);
      broadcast("store:status", { supplierId: saved.id, isOpen: saved.isOpen });
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/suppliers/")) {
      const id = pathname.replace("/api/admin/suppliers/", "");
      const ok = marketplaceDb.deleteSupplier(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Riders Full CRUD & KYC Verification
    const adminGovVerifyRiderMatch = pathname.match(/^\/api\/admin\/riders\/([^/]+)\/gov-verify$/);
    if (upperMethod === "POST" && adminGovVerifyRiderMatch) {
      const id = adminGovVerifyRiderMatch[1];
      const existing = marketplaceDb.getRiderById(id);
      if (!existing) return { status: 404, body: { error: "Rider not found." } };
      const govSummary = await runGovernmentVerification(
        {
          fullName: existing.fullName,
          phone: existing.phone,
          vehicleType: existing.vehicleType,
          vehicleNumber: existing.vehicleNumber,
          drivingLicense: existing.drivingLicense,
          aadhaarNumber: existing.aadhaarNumber,
          dob: typeof body?.dob === "string" && body.dob.trim() ? body.dob.trim() : undefined,
        },
        env
      );
      const updated =
        marketplaceDb.applyGovVerificationResult(existing.id, govSummary, env) || existing;
      broadcast("catalog:updated", { type: "rider", id: updated.id });
      return {
        status: 200,
        body: {
          success: true,
          rider: updated,
          govVerification: govSummary,
        },
      };
    }

    const adminVerifyRiderMatch = pathname.match(/^\/api\/admin\/riders\/([^/]+)\/verify$/);
    if (upperMethod === "PATCH" && adminVerifyRiderMatch) {
      const id = adminVerifyRiderMatch[1];
      const decision = body?.decision;
      if (decision !== "approved" && decision !== "rejected" && decision !== "pending") {
        return {
          status: 400,
          body: { error: 'Decision must be "approved", "rejected", or "pending".' },
        };
      }
      const notes = String(body?.notes || "").trim();
      if (decision === "rejected" && notes.length < 5) {
        return {
          status: 400,
          body: { error: "Please provide a clear rejection reason (at least 5 characters) so the rider can fix their details." },
        };
      }
      const updated = marketplaceDb.verifyRiderAdmin(
        id,
        decision,
        notes,
        auth.email || "owner",
        env
      );
      if (!updated) return { status: 404, body: { error: "Rider not found." } };
      broadcast("catalog:updated", { type: "rider", id: updated.id });
      return { status: 200, body: { success: true, rider: updated } };
    }

    if (upperMethod === "POST" && pathname === "/api/admin/riders") {
      const saved = marketplaceDb.saveRiderAdmin(body || {}, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/riders/")) {
      const id = pathname.replace("/api/admin/riders/", "");
      const saved = marketplaceDb.saveRiderAdmin({ ...(body || {}), id }, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/riders/")) {
      const id = pathname.replace("/api/admin/riders/", "");
      const ok = marketplaceDb.deleteRider(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Orders Edit & Delete
    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/orders/")) {
      const id = pathname.replace("/api/admin/orders/", "");
      const updated = marketplaceDb.updateOrderAdmin(id, body || {}, env);
      if (!updated) return { status: 404, body: { error: "Order not found." } };
      broadcast("order:updated", { order: updated });
      return { status: 200, body: updated };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/orders/")) {
      const id = pathname.replace("/api/admin/orders/", "");
      const ok = marketplaceDb.deleteOrder(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Users Full CRUD
    if (upperMethod === "POST" && pathname === "/api/admin/users") {
      const saved = marketplaceDb.saveUserAdmin(body || {}, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/users/")) {
      const id = pathname.replace("/api/admin/users/", "");
      const saved = marketplaceDb.saveUserAdmin({ ...(body || {}), id }, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/users/")) {
      const id = pathname.replace("/api/admin/users/", "");
      const ok = marketplaceDb.deleteUser(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Penalties Edit, Review, Delete
    const reviewMatch = pathname.match(/^\/api\/admin\/penalties\/([^/]+)\/review$/);
    if (upperMethod === "POST" && reviewMatch) {
      const result = marketplaceDb.reviewPenalty(reviewMatch[1], body?.decision, env);
      if (result.error) return { status: 400, body: { error: result.error } };
      broadcast("penalty:updated", { penalty: result.penalty });
      return { status: 200, body: result };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/penalties/")) {
      const id = pathname.replace("/api/admin/penalties/", "");
      const updated = marketplaceDb.updatePenaltyAdmin(id, body || {}, env);
      if (!updated) return { status: 404, body: { error: "Penalty not found." } };
      broadcast("penalty:updated", { penalty: updated });
      return { status: 200, body: updated };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/penalties/")) {
      const id = pathname.replace("/api/admin/penalties/", "");
      const ok = marketplaceDb.deletePenalty(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Complaints Edit & Delete
    if ((upperMethod === "PATCH" || upperMethod === "PUT") && pathname.startsWith("/api/admin/complaints/")) {
      const id = pathname.replace("/api/admin/complaints/", "");
      const comp =
        upperMethod === "PATCH"
          ? marketplaceDb.updateComplaintStatus(id, body?.status, body?.notes, env)
          : marketplaceDb.updateComplaintAdmin(id, body || {}, env);
      if (!comp) return { status: 404, body: { error: "Complaint not found." } };
      broadcast("complaint:updated", { complaint: comp });
      return { status: 200, body: comp };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/complaints/")) {
      const id = pathname.replace("/api/admin/complaints/", "");
      const ok = marketplaceDb.deleteComplaint(id, env);
      return { status: 200, body: { success: ok } };
    }

    // Service Areas Full CRUD
    if (upperMethod === "POST" && pathname === "/api/admin/service-areas") {
      const saved = marketplaceDb.saveServiceArea(body || {}, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/service-areas/")) {
      const id = pathname.replace("/api/admin/service-areas/", "");
      const saved = marketplaceDb.saveServiceArea({ ...(body || {}), id }, env);
      return { status: 200, body: saved };
    }

    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/service-areas/")) {
      const id = pathname.replace("/api/admin/service-areas/", "");
      const ok = marketplaceDb.deleteServiceArea(id, env);
      return { status: 200, body: { success: ok } };
    }
  }

  // --- Razorpay Config & Payments ---
  if (upperMethod === "GET" && pathname === "/api/payments/razorpay/config") {
    const keyId = readEnv("RAZORPAY_KEY_ID", env);
    const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
    const configured = Boolean(
      keyId && !keyId.includes("YourKeyHere") && keySecret && !keySecret.includes("YourSecretKeyHere")
    );
    return { status: 200, body: { configured, keyId: configured ? keyId : null, currency: "INR" } };
  }

  if (upperMethod === "POST" && pathname === "/api/payments/razorpay/create-order") {
    const amountInr = Number(body?.amount);
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      return { status: 400, body: { error: "Valid payment amount is required." } };
    }
    const keyId = readEnv("RAZORPAY_KEY_ID", env);
    const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
    const configured = Boolean(
      keyId && !keyId.includes("YourKeyHere") && keySecret && !keySecret.includes("YourSecretKeyHere")
    );

    if (!configured) {
      return {
        status: 200,
        body: {
          configured: false,
          orderId: `order_fb_${Date.now()}`,
          amountPaise: Math.round(amountInr * 100),
          currency: "INR",
        },
      };
    }

    try {
      const auth = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          currency: "INR",
          receipt: `rcpt_${Date.now()}`,
          payment_capture: 1,
        }),
      });
      const rzpData = (await rzpRes.json()) as any;
      if (!rzpRes.ok) {
        return {
          status: 400,
          body: { error: rzpData?.error?.description || "Razorpay order creation failed." },
        };
      }
      return {
        status: 200,
        body: {
          configured: true,
          keyId,
          orderId: rzpData.id,
          amountPaise: rzpData.amount,
          currency: rzpData.currency,
        },
      };
    } catch {
      return { status: 500, body: { error: "Failed to connect to Razorpay API." } };
    }
  }

  if (upperMethod === "POST" && pathname === "/api/payments/razorpay/verify") {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};
    const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
    const configured = Boolean(keySecret && !keySecret.includes("YourSecretKeyHere"));
    if (!configured) {
      return { status: 200, body: { verified: true, mode: "sandbox" } };
    }
    const expected = await hmacSha256Hex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expected !== razorpay_signature) {
      return { status: 400, body: { verified: false, error: "Invalid Razorpay signature." } };
    }
    return { status: 200, body: { verified: true, mode: "live" } };
  }

  // --- Admin SQL Schema Exporter check ---
  if (upperMethod === "GET" && pathname === "/api/export-supabase-sql") {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    return { status: 200, body: { delegatedToNodeOrFallback: true } };
  }

  return { status: 404, body: { error: "API route not found." } };
}
