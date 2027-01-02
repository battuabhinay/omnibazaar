import type { DeliveryPartner, SupplierProfile, User, UserRole } from "../types/marketplace.ts";
import { marketplaceDb } from "./marketplaceDb.ts";
import { getConfiguredOwnerEmail, readEnv, type RuntimeEnv } from "./runtimeEnv.ts";
import { resolveDatabase, type SqlDatabase } from "./sqlDatabase.ts";
import {
  findCredentialByEmail,
  findCredentialById,
  findCredentialByPhone,
  insertCredential,
  markEmailVerified,
  markPhoneVerified,
  updateCredentialProfile,
  upsertCustomerProfileRow,
} from "./authStore.ts";
import { hashPassword, verifyPassword } from "./passwordHash.ts";
import { consumeOtp, generateOtpCode, getOtpResendWaitSeconds, saveOtp } from "./otpStore.ts";
import {
  consumeEmailOtp,
  generateEmailOtpCode,
  getEmailResendWaitSeconds,
  saveEmailOtp,
} from "./emailVerificationStore.ts";
import { getEmailSettings, sendVerificationEmail } from "./emailSender.ts";
import { getSmsSettings, sendSmsCode } from "./smsSender.ts";
import { consumeRateLimit, clearRateLimit } from "./rateLimit.ts";
import {
  clearOwnerSessionCookieHeader,
  clearSessionCookieHeader,
  createOwnerSessionCookieHeader,
  createSessionCookieHeader,
  getHeader,
  getSessionSecret,
  missingSessionSecretResponse,
  readVerifiedSessionUserId,
  unauthorizedResponse,
  verifyOwnerRequest,
} from "./sessionCookies.ts";

export interface AuthRouteInput {
  method: string;
  pathname: string;
  headers: Record<string, string | undefined>;
  body: any;
  env?: RuntimeEnv;
}

export interface AuthRouteResult {
  status: number;
  headers?: Record<string, string>;
  body: any;
}

const AUTH_ROUTE_PATHS = [
  "/api/auth/me",
  "/api/auth/logout",
  "/api/auth/switch-role",
  "/api/auth/config",
  "/api/auth/oauth/google",
  "/api/auth/oauth/google/callback",
  "/api/auth/otp/send",
  "/api/auth/otp/verify",
  "/api/auth/email/login",
  "/api/auth/email/signup",
  "/api/auth/email/verify",
  "/api/auth/email/resend",
  "/api/owner/login",
  "/api/owner/logout",
  "/api/owner/verify",
];

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTE_PATHS.includes(pathname);
}

function json(status: number, body: any, headers?: Record<string, string>): AuthRouteResult {
  return headers ? { status, body, headers } : { status, body };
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

function phoneDigits(phone: string | undefined): string {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

function findSupplierByEmail(email: string): SupplierProfile | undefined {
  const lower = email.trim().toLowerCase();
  return marketplaceDb.getSuppliers().find((s) => (s.email || "").trim().toLowerCase() === lower);
}

let currentActiveRole: Exclude<UserRole, "admin"> = "customer";

interface SignedInProfiles {
  user: User;
  supplierProfile: SupplierProfile | null;
  supplierShops: SupplierProfile[];
  riderProfile: DeliveryPartner | null;
}

function resolveSignedInProfiles(
  user: User,
  matchedSupplier?: SupplierProfile | null,
  matchedRider?: DeliveryPartner | null
): SignedInProfiles {
  const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
  const supplierProfile = supplierShops[0] || matchedSupplier || null;
  const riderProfile = marketplaceDb.getRiderByUserId(user.id) || matchedRider || null;
  const finalRole: UserRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : user.role || "customer";
  return {
    user: { ...user, role: finalRole },
    supplierProfile,
    supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
    riderProfile,
  };
}

async function respondSignedIn(
  user: User,
  headers: Record<string, string | undefined>,
  env: RuntimeEnv | undefined,
  matchedSupplier?: SupplierProfile | null,
  matchedRider?: DeliveryPartner | null
): Promise<AuthRouteResult> {
  const profiles = resolveSignedInProfiles(user, matchedSupplier, matchedRider);
  const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
  return {
    status: 200,
    headers: { "Set-Cookie": sessionCookie },
    body: { success: true, ...profiles },
  };
}

/** Makes sure a D1 credential row exists for a marketplace user signed in by phone. */
async function ensurePhoneCredential(
  db: SqlDatabase,
  user: User,
  phone: string
): Promise<void> {
  const existing = await findCredentialByPhone(db, phone);
  if (existing) {
    if (existing.id !== user.id) {
      await updateCredentialProfile(db, existing.id, { phone: null });
    } else {
      await markPhoneVerified(db, existing.id, phone);
    }
    await upsertCustomerProfileRow(db, {
      userId: user.id,
      email: user.email,
      phone,
      fullName: user.fullName,
      emailVerified: existing.emailVerified,
      phoneVerified: true,
    });
    return;
  }
  await insertCredential(db, {
    id: user.id,
    email: null,
    phone,
    fullName: user.fullName,
    passwordHash: "otp-only",
    emailVerified: false,
    phoneVerified: true,
    authProvider: "phone",
  });
  await upsertCustomerProfileRow(db, {
    userId: user.id,
    email: user.email,
    phone,
    fullName: user.fullName,
    emailVerified: false,
    phoneVerified: true,
  });
}
export async function handleAuthRoutes(input: AuthRouteInput): Promise<AuthRouteResult | null> {
  const pathname = input.pathname;
  if (!isAuthRoute(pathname)) return null;
  const method = input.method.toUpperCase();
  const { headers, body, env } = input;

  if (method === "GET" && pathname === "/api/auth/me") {
    const sessionUid = await readVerifiedSessionUserId(headers, env);
    const anonymous = {
      authenticated: false,
      user: null,
      activeRole: "customer",
      supplierProfile: null,
      supplierShops: [],
      riderProfile: null,
    };
    if (!sessionUid) return json(200, anonymous);
    const user = marketplaceDb.getUserById(sessionUid);
    if (!user) {
      return json(200, anonymous, { "Set-Cookie": clearSessionCookieHeader(headers) });
    }
    const digits = phoneDigits(user.phone);
    const emailLower = String(user.email || "").trim().toLowerCase();
    const supplierShopsByUser = marketplaceDb.getSuppliersByUserId(user.id);
    const matchedSupplier =
      supplierShopsByUser[0] ||
      marketplaceDb.getSuppliers().find(
        (s) =>
          (emailLower && (s.email || "").trim().toLowerCase() === emailLower) ||
          (digits.length === 10 && phoneDigits(s.phone) === digits)
      ) ||
      null;
    const riderProfile =
      marketplaceDb.getRiderByUserId(user.id) ||
      marketplaceDb.getRiders().find(
        (r) => digits.length === 10 && phoneDigits(r.phone) === digits
      ) ||
      null;
    const finalRole: Exclude<UserRole, "admin"> = matchedSupplier
      ? "supplier"
      : riderProfile
      ? "delivery"
      : "customer";
    const refreshedCookie = await createSessionCookieHeader(user.id, headers, env);
    return json(
      200,
      {
        authenticated: true,
        user: { ...user, role: finalRole },
        activeRole: finalRole,
        supplierProfile: matchedSupplier,
        supplierShops:
          supplierShopsByUser.length > 0
            ? supplierShopsByUser
            : matchedSupplier
            ? [matchedSupplier]
            : [],
        riderProfile,
      },
      { "Set-Cookie": refreshedCookie }
    );
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    return json(200, { success: true }, { "Set-Cookie": clearSessionCookieHeader(headers) });
  }

  if (method === "POST" && pathname === "/api/auth/switch-role") {
    const { role } = (body || {}) as { role: UserRole };
    if (role === "admin") {
      return json(403, { error: "Access Denied. You are not authorized." });
    }
    if (!["customer", "supplier", "delivery"].includes(role)) {
      return json(400, { error: "Invalid role specified." });
    }
    currentActiveRole = role as Exclude<UserRole, "admin">;
    const user = marketplaceDb.getUserByRole(currentActiveRole);
    return json(200, { success: true, activeRole: currentActiveRole, user });
  }

  if (method === "GET" && pathname === "/api/auth/config") {
    const db = resolveDatabase(env);
    const sms = getSmsSettings(env);
    const googleReady = Boolean(
      readEnv("GOOGLE_CLIENT_ID", env) && readEnv("GOOGLE_CLIENT_SECRET", env)
    );
    const signInReady = Boolean(db) && Boolean(getSessionSecret(env));
    return json(200, {
      emailEnabled: true,
      googleEnabled: signInReady && googleReady,
      phoneEnabled: signInReady && (sms.configured || sms.echoCodes),
      signupEnabled: signInReady,
    });
  }

  if (method === "POST" && pathname === "/api/auth/oauth/google") {
    const clientId = readEnv("GOOGLE_CLIENT_ID", env);
    const clientSecret = readEnv("GOOGLE_CLIENT_SECRET", env);
    if (!clientId || !clientSecret || !getSessionSecret(env)) {
      return json(400, {
        success: false,
        error:
          "Google sign-in is not configured yet for this deployment. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable it.",
      });
    }
    const { redirectTo } = (body || {}) as { redirectTo?: string };
    const reqOrigin = getHeader(headers, "origin").trim();
    let origin = reqOrigin && /^https?:\/\//i.test(reqOrigin) ? reqOrigin.replace(/\/+$/, "") : "";
    if (!origin && redirectTo && /^https?:\/\//i.test(redirectTo)) {
      try {
        origin = new URL(redirectTo).origin;
      } catch {
        origin = "";
      }
    }
    if (!origin) {
      const host = getHeader(headers, "host").trim();
      const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
      const proto =
        !isLocal || getHeader(headers, "x-forwarded-proto").includes("https")
          ? "https"
          : "http";
      origin = host ? `${proto}://${host}` : "https://omnibazaar.battuabhi7.workers.dev";
    }
    const callbackUrl = `${origin}/api/auth/oauth/google/callback`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      prompt: "select_account",
      access_type: "online",
    });
    return json(200, {
      success: true,
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    });
  }

  if (method === "GET" && pathname === "/api/auth/oauth/google/callback") {
    const clientId = readEnv("GOOGLE_CLIENT_ID", env);
    const clientSecret = readEnv("GOOGLE_CLIENT_SECRET", env);
    const host = getHeader(headers, "host").trim();
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const proto =
      !isLocal ||
      getHeader(headers, "x-forwarded-proto").includes("https") ||
      getHeader(headers, "referer").startsWith("https://") ||
      Boolean(env?.CF_PAGES)
        ? "https"
        : "http";
    const origin = host ? `${proto}://${host}` : "https://omnibazaar.battuabhi7.workers.dev";
    const callbackUrl = `${origin}/api/auth/oauth/google/callback`;
    const redirectHome = (errorMsg?: string, extraHeaders?: Record<string, string>): AuthRouteResult => ({
      status: 302,
      headers: {
        Location: errorMsg ? `${origin}/?authError=${encodeURIComponent(errorMsg)}` : `${origin}/`,
        ...(extraHeaders || {}),
      },
      body: {},
    });

    if (!clientId || !clientSecret || !getSessionSecret(env)) {
      return redirectHome("Google sign-in is not configured.");
    }
    const code = (body as { code?: string } | undefined)?.code || "";
    if (!code) {
      return redirectHome("Google sign-in was cancelled.");
    }
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
        }),
      });
      const tokenData = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
      if (!tokenRes.ok || !tokenData.access_token) {
        return redirectHome("Could not verify Google sign-in. Please try again.");
      }
      const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const googleUser = (await userRes.json().catch(() => ({}))) as {
        email?: string;
        name?: string;
        picture?: string;
        email_verified?: boolean;
      };
      const verifiedEmail = String(googleUser.email || "").trim().toLowerCase();
      if (!userRes.ok || !verifiedEmail) {
        return redirectHome("Unable to read your Google email address.");
      }
      if (googleUser.email_verified === false) {
        return redirectHome("Your Google email address must be verified before signing in.");
      }
      const matchedSupplier = findSupplierByEmail(verifiedEmail);
      const matchedRider = marketplaceDb
        .getRiders()
        .find((r) => (r as any).email && String((r as any).email).trim().toLowerCase() === verifiedEmail);
      if (matchedSupplier || matchedRider) {
        return redirectHome(
          "Continue with Google is for customers only. Please sign in with your partner email and password."
        );
      }
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: googleUser.name || verifiedEmail.split("@")[0] || "Omnibazaar Customer",
          email: verifiedEmail,
          avatarUrl: googleUser.picture,
          role: "customer",
        },
        env
      );
      const db = resolveDatabase(env);
      if (db) {
        try {
          const existingByEmail = await findCredentialByEmail(db, verifiedEmail);
          const existingById = existingByEmail ? null : await findCredentialById(db, user.id);
          const existingCred = existingByEmail || existingById;
          if (existingCred) {
            if (!existingCred.emailVerified) {
              await markEmailVerified(db, existingCred.id);
            }
            await upsertCustomerProfileRow(db, {
              userId: user.id,
              email: verifiedEmail,
              phone: user.phone,
              fullName: user.fullName,
              emailVerified: true,
              phoneVerified: existingCred.phoneVerified,
            });
          } else {
            await insertCredential(db, {
              id: user.id,
              email: verifiedEmail,
              phone: null,
              fullName: user.fullName,
              passwordHash: "google-oauth",
              emailVerified: true,
              phoneVerified: false,
              authProvider: "google",
            });
            await upsertCustomerProfileRow(db, {
              userId: user.id,
              email: verifiedEmail,
              phone: user.phone,
              fullName: user.fullName,
              emailVerified: true,
              phoneVerified: false,
            });
          }
        } catch (syncErr) {
          console.warn("Google OAuth D1 profile sync warning:", syncErr);
        }
      }
      const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
      return redirectHome(undefined, { "Set-Cookie": sessionCookie });
    } catch (error) {
      console.warn("Google OAuth callback failed:", error);
      return redirectHome("Unable to complete Google sign-in right now.");
    }
  }
  if (method === "POST" && pathname === "/api/auth/otp/send") {
    const { phone } = (body || {}) as { phone?: string };
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    if (!normalizedPhone) {
      return json(400, { error: "Please provide a valid 10-digit Indian mobile number." });
    }
    const db = resolveDatabase(env);
    if (!db || !getSessionSecret(env)) {
      return json(503, {
        error: "Mobile sign-in is temporarily unavailable. Please use email and password.",
      });
    }
    const waitSeconds = await getOtpResendWaitSeconds(db, normalizedPhone);
    if (waitSeconds > 0) {
      return json(429, {
        error: `Please wait ${waitSeconds} seconds before requesting a new code.`,
        retryAfterSeconds: waitSeconds,
      });
    }
    if (!consumeRateLimit(`otp-send:${normalizedPhone}`, 5, 10 * 60_000)) {
      return json(429, {
        error: "Too many verification-code requests. Please wait a moment before trying again.",
      });
    }
    const sms = getSmsSettings(env);
    if (!sms.configured && !sms.echoCodes) {
      return json(503, {
        error:
          "Mobile OTP sign-in is not configured for this deployment. Please sign in with your email and password.",
      });
    }
    const code = generateOtpCode();
    await saveOtp(db, normalizedPhone, code);
    if (sms.configured) {
      const delivered = await sendSmsCode(env, normalizedPhone, code);
      if (!delivered.sent) {
        return json(503, {
          error: delivered.error || "Unable to send a verification code right now.",
        });
      }
    } else {
      console.log(`[otp] Verification code for ${normalizedPhone}: ${code}`);
    }
    return json(200, {
      success: true,
      phone: normalizedPhone,
      message: `Verification code sent to ${normalizedPhone}.`,
      ...(sms.configured ? {} : { devCode: code }),
    });
  }

  if (method === "POST" && pathname === "/api/auth/otp/verify") {
    const { phone, otp, fullName } = (body || {}) as {
      phone?: string;
      otp?: string;
      fullName?: string;
    };
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    const token = String(otp || "").trim();
    if (!normalizedPhone || !/^\d{4,8}$/.test(token)) {
      return json(400, { error: "Enter a valid Indian mobile number and verification code." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, {
        error: "Authentication service is temporarily unavailable. Please try again later.",
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    if (!consumeRateLimit(`otp-verify:${normalizedPhone}`, 15, 10 * 60_000)) {
      return json(429, {
        error: "Too many verification attempts. Wait before requesting another code.",
      });
    }
    const result = await consumeOtp(db, normalizedPhone, token);
    if (result !== "ok") {
      if (result === "too-many") {
        return json(429, {
          error: "Too many incorrect attempts. Please request a new verification code.",
        });
      }
      if (result === "expired") {
        return json(401, {
          error: "This verification code has expired. Please request a new code.",
        });
      }
      if (result === "missing") {
        return json(401, {
          error: "No active verification code found. Please request a new code.",
        });
      }
      return json(401, { error: "Invalid verification code. Please check and try again." });
    }
    clearRateLimit(`otp-verify:${normalizedPhone}`);

    const digits = phoneDigits(normalizedPhone);
    const matchedSupplierByPhone = marketplaceDb
      .getSuppliers()
      .find((s) => digits.length === 10 && phoneDigits(s.phone) === digits);
    const matchedRiderByPhone = marketplaceDb
      .getRiders()
      .find((r) => digits.length === 10 && phoneDigits(r.phone) === digits);
    const detectedRole: UserRole = matchedSupplierByPhone
      ? "supplier"
      : matchedRiderByPhone
      ? "delivery"
      : "customer";

    const user = marketplaceDb.upsertAuthenticatedUser(
      {
        fullName:
          String(fullName || "").trim() ||
          matchedSupplierByPhone?.ownerName ||
          matchedRiderByPhone?.fullName ||
          "Omnibazaar Customer",
        phone: normalizedPhone,
        role: detectedRole,
      },
      env
    );
    await ensurePhoneCredential(db, user, normalizedPhone);
    return respondSignedIn(user, headers, env, matchedSupplierByPhone, matchedRiderByPhone);
  }
  if (method === "POST" && pathname === "/api/auth/email/login") {
    const { email, password } = (body || {}) as { email?: string; password?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword) {
      return json(400, { success: false, error: "Email and password are required." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, {
        success: false,
        error: "Sign-in is temporarily unavailable. Please try again shortly.",
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    if (!consumeRateLimit(`email-login:${cleanEmail}`, 20, 10 * 60_000)) {
      return json(429, {
        success: false,
        error: "Too many sign-in attempts. Please wait a moment before trying again.",
      });
    }
    const invalidCredentials = {
      success: false,
      error: "Incorrect email or password. If you are new here, switch to Create Account.",
    };
    try {
      const credential = await findCredentialByEmail(db, cleanEmail);
      if (!credential) {
        return json(401, {
          success: false,
          error: "Unverified or unregistered email. Please check your email or create an account first.",
        });
      }
      const passwordOk = await verifyPassword(cleanPassword, credential.passwordHash);
      if (!passwordOk) {
        return json(401, {
          success: false,
          error: "Wrong password. Please enter the correct password and try again.",
        });
      }
      const emailSettings = getEmailSettings(env);
      if (
        !credential.emailVerified &&
        credential.authProvider === "email" &&
        emailSettings.configured
      ) {
        return json(403, {
          success: false,
          verificationRequired: true,
          email: cleanEmail,
          error: "Unverified email. Please verify your email address before signing in.",
        });
      }
      clearRateLimit(`email-login:${cleanEmail}`);
      const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
      const matchedRider =
        marketplaceDb.getRiderByUserId(credential.id) ||
        (credential.phone
          ? marketplaceDb
              .getRiders()
              .find((r) => phoneDigits(r.phone) === phoneDigits(credential.phone || ""))
          : undefined) ||
        null;
      const resolvedRole: UserRole = matchedSupplierByEmail
        ? "supplier"
        : matchedRider
        ? "delivery"
        : "customer";
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: credential.fullName || cleanEmail.split("@")[0] || "Omnibazaar Member",
          email: cleanEmail,
          role: resolvedRole,
        },
        env
      );
      return respondSignedIn(user, headers, env, matchedSupplierByEmail, matchedRider);
    } catch (error) {
      console.warn("Email sign-in failed:", error);
      return json(503, {
        success: false,
        error: "Unable to connect to the database right now. Please try again later.",
      });
    }
  }

  if (method === "POST" && pathname === "/api/auth/email/signup") {
    const { email, password, fullName } = (body || {}) as {
      email?: string;
      password?: string;
      fullName?: string;
    };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const cleanFullName = String(fullName || "").trim() || cleanEmail.split("@")[0] || "Omnibazaar Customer";
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return json(400, {
        success: false,
        error: "Unverified or invalid email address. Please enter a valid email address.",
      });
    }
    if (cleanPassword.length < 6) {
      return json(400, {
        success: false,
        error: "Password must be at least 6 characters long.",
      });
    }
    const configuredOwnerEmail = getConfiguredOwnerEmail(env);
    if (configuredOwnerEmail && cleanEmail === configuredOwnerEmail) {
      return json(403, { success: false, error: "This email address cannot be registered here." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, {
        success: false,
        error: "Account creation is temporarily unavailable. Please try again shortly.",
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    try {
      const existing = await findCredentialByEmail(db, cleanEmail);
      if (existing) {
        return json(409, {
          success: false,
          error: "An account with this email already exists. Please sign in instead.",
        });
      }
      const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
      if (matchedSupplierByEmail) {
        return json(403, {
          success: false,
          error: "Customer account signup is for customers only. Shopkeepers must sign in with their registered partner account.",
        });
      }
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: cleanFullName,
          email: cleanEmail,
          role: "customer",
        },
        env
      );
      const emailSettings = getEmailSettings(env);
      // Only enforce email OTP gating when a real email provider (Resend) is configured,
      // so production users never see test codes or get locked out without email delivery.
      const needsVerification = emailSettings.configured;
      const passwordHash = await hashPassword(cleanPassword);
      await insertCredential(db, {
        id: user.id,
        email: cleanEmail,
        phone: null,
        fullName: cleanFullName,
        passwordHash,
        emailVerified: !needsVerification,
        phoneVerified: false,
        authProvider: "email",
      });
      await upsertCustomerProfileRow(db, {
        userId: user.id,
        email: cleanEmail,
        phone: user.phone,
        fullName: cleanFullName,
        emailVerified: !needsVerification,
        phoneVerified: false,
      });
      if (needsVerification) {
        const code = generateEmailOtpCode();
        await saveEmailOtp(db, cleanEmail, code);
        if (emailSettings.configured) {
          const delivered = await sendVerificationEmail(env, cleanEmail, code, cleanFullName);
          if (!delivered.sent) {
            return json(503, {
              success: false,
              verificationRequired: true,
              email: cleanEmail,
              error: delivered.error || "Account created, but we could not send the verification email. Please tap Resend.",
            });
          }
        } else {
          console.log(`[email-otp] Verification code for ${cleanEmail}: ${code}`);
        }
        return json(200, {
          success: true,
          confirmationRequired: true,
          email: cleanEmail,
          message: `Verification code sent to ${cleanEmail}. Enter the 6-digit code to activate your account.`,
          resendAfterSeconds: 60,
          ...(emailSettings.configured ? {} : { devCode: code }),
        });
      }
      return respondSignedIn(user, headers, env, matchedSupplierByEmail, null);
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error).toLowerCase();
      if (message.includes("unique") || message.includes("constraint")) {
        return json(409, {
          success: false,
          error: "An account with this email already exists. Please sign in instead.",
        });
      }
      console.warn("Account creation failed:", error);
      return json(503, {
        success: false,
        error: "Unable to create account right now. Please try again shortly.",
      });
    }
  }

  if (method === "POST" && pathname === "/api/auth/email/verify") {
    const { email, code } = (body || {}) as { email?: string; code?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();
    if (!cleanEmail || !cleanEmail.includes("@") || !/^\d{6}$/.test(cleanCode)) {
      return json(400, {
        success: false,
        error: "Enter a valid email address and 6-digit verification code.",
      });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, { success: false, error: "Verification service is temporarily unavailable." });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const credential = await findCredentialByEmail(db, cleanEmail);
    if (!credential) {
      return json(404, { success: false, error: "No account found for this email address." });
    }
    if (credential.emailVerified) {
      const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: credential.fullName,
          email: cleanEmail,
          role: matchedSupplierByEmail ? "supplier" : "customer",
        },
        env
      );
      return respondSignedIn(user, headers, env, matchedSupplierByEmail, null);
    }
    const result = await consumeEmailOtp(db, cleanEmail, cleanCode);
    if (result !== "ok") {
      if (result === "expired") {
        return json(401, {
          success: false,
          error: "This verification code has expired. Please request a new code.",
        });
      }
      if (result === "too-many") {
        return json(429, {
          success: false,
          error: "Too many incorrect attempts. Please request a new verification code.",
        });
      }
      if (result === "missing") {
        return json(401, {
          success: false,
          error: "No active verification code found. Please tap Resend code.",
        });
      }
      return json(401, {
        success: false,
        error: "Invalid verification code. Please check your email and try again.",
      });
    }
    await markEmailVerified(db, credential.id);
    const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
    const user = marketplaceDb.upsertAuthenticatedUser(
      {
        fullName: credential.fullName,
        email: cleanEmail,
        role: matchedSupplierByEmail ? "supplier" : "customer",
      },
      env
    );
    await upsertCustomerProfileRow(db, {
      userId: user.id,
      email: cleanEmail,
      phone: user.phone,
      fullName: user.fullName,
      emailVerified: true,
      phoneVerified: credential.phoneVerified,
    });
    return respondSignedIn(user, headers, env, matchedSupplierByEmail, null);
  }

  if (method === "POST" && pathname === "/api/auth/email/resend") {
    const { email } = (body || {}) as { email?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return json(400, { success: false, error: "Please provide a valid email address." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, { success: false, error: "Verification service is temporarily unavailable." });
    }
    const credential = await findCredentialByEmail(db, cleanEmail);
    if (!credential) {
      return json(404, { success: false, error: "No account found for this email address." });
    }
    if (credential.emailVerified) {
      return json(200, {
        success: true,
        alreadyVerified: true,
        message: "This email is already verified. You can sign in now.",
      });
    }
    const waitSeconds = await getEmailResendWaitSeconds(db, cleanEmail);
    if (waitSeconds > 0) {
      return json(429, {
        success: false,
        retryAfterSeconds: waitSeconds,
        error: `Please wait ${waitSeconds} seconds before resending a code.`,
      });
    }
    const emailSettings = getEmailSettings(env);
    if (!emailSettings.configured && !emailSettings.echoCodes) {
      return json(503, {
        success: false,
        error: "Email delivery is not configured yet for this deployment.",
      });
    }
    const code = generateEmailOtpCode();
    await saveEmailOtp(db, cleanEmail, code);
    if (emailSettings.configured) {
      const delivered = await sendVerificationEmail(env, cleanEmail, code, credential.fullName);
      if (!delivered.sent) {
        return json(503, {
          success: false,
          error: delivered.error || "Could not send verification email right now.",
        });
      }
    } else {
      console.log(`[email-otp] Resent verification code for ${cleanEmail}: ${code}`);
    }
    return json(200, {
      success: true,
      email: cleanEmail,
      message: `A new verification code has been sent to ${cleanEmail}.`,
      resendAfterSeconds: 60,
      ...(emailSettings.configured ? {} : { devCode: code }),
    });
  }
  if (method === "POST" && pathname === "/api/owner/login") {
    const ownerEmail = getConfiguredOwnerEmail(env);
    if (!ownerEmail) {
      return json(503, {
        authorized: false,
        error: "Owner sign-in is not configured for this deployment.",
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { email, password } = (body || {}) as { email?: string; password?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "").trim();
    if (!cleanEmail || !cleanPassword) {
      return json(400, { authorized: false, error: "Email and password are required." });
    }
    if (cleanEmail !== ownerEmail) {
      return json(403, {
        authorized: false,
        error: "Unverified or unauthorized owner email. Access denied.",
      });
    }
    if (!consumeRateLimit(`owner-login:${cleanEmail}`, 10, 10 * 60_000)) {
      return json(429, {
        authorized: false,
        error: "Too many sign-in attempts. Wait before trying again.",
      });
    }
    const db = resolveDatabase(env);
    const envPassword = readEnv("OWNER_ADMIN_PASSWORD", env);
    try {
      let ownerUid = "usr-owner-admin";
      let ownerName = "Marketplace Owner";
      let authenticated = false;
      if (envPassword && constantTimeStringEqual(cleanPassword, envPassword)) {
        authenticated = true;
      }
      if (!authenticated && db) {
        const credential = await findCredentialByEmail(db, ownerEmail);
        if (credential) {
          const passwordOk = await verifyPassword(cleanPassword, credential.passwordHash);
          if (passwordOk) {
            authenticated = true;
            ownerUid = credential.id;
            ownerName = credential.fullName || ownerName;
          }
        } else if (!envPassword) {
          return json(503, {
            authorized: false,
            error:
              "Owner sign-in is not configured for this deployment. Set OWNER_ADMIN_PASSWORD or create the owner account.",
          });
        }
      } else if (!authenticated && !envPassword) {
        return json(503, {
          authorized: false,
          error: "Owner sign-in is not configured for this deployment.",
        });
      }
      if (!authenticated) {
        return json(401, {
          authorized: false,
          error: "Wrong password. Please enter the correct owner password.",
        });
      }
      clearRateLimit(`owner-login:${cleanEmail}`);
      const ownerCookie = await createOwnerSessionCookieHeader(
        { uid: ownerUid, email: ownerEmail, name: ownerName },
        headers,
        env
      );
      return json(
        200,
        {
          authorized: true,
          user: {
            id: ownerUid,
            role: "admin",
            phone: "",
            fullName: ownerName,
            email: ownerEmail,
            createdAt: new Date().toISOString(),
            status: "active",
          },
        },
        { "Set-Cookie": ownerCookie }
      );
    } catch (error) {
      console.warn("Owner sign-in failed:", error);
      return json(503, {
        authorized: false,
        error: "Unable to verify your credentials right now. Please try again later.",
      });
    }
  }

  if (method === "POST" && pathname === "/api/owner/logout") {
    return json(200, { success: true }, { "Set-Cookie": clearOwnerSessionCookieHeader(headers) });
  }

  if (method === "POST" && pathname === "/api/owner/verify") {
    const verification = await verifyOwnerRequest(headers, env);
    if (!verification.authorized || !verification.email) {
      return {
        ...unauthorizedResponse(),
        headers: { "Set-Cookie": clearOwnerSessionCookieHeader(headers) },
      } as AuthRouteResult;
    }
    return json(200, {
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
    });
  }

  return null;
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
