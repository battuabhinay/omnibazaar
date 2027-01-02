import { recordActivity } from "./activityLog.ts";
import { authorize, redact } from "./accessControl.ts";
import { marketplaceDb } from "./marketplaceDb.ts";
import { getConfiguredOwnerEmail, readEnv, type RuntimeEnv } from "./runtimeEnv.ts";
import { isDatabaseConfigured, resolveDatabase } from "./sqlDatabase.ts";
import { getRealtimeSettings, publishRealtimeEvent } from "./realtimePublisher.ts";
import type { UserRole } from "../types/marketplace.ts";
import type { RealtimeEvent } from "./realtimeBroadcaster.ts";
import { getEffectiveRiderStatus, validateRiderDocuments } from "../lib/riderVerification.ts";
import { getGovKycConfig, runGovernmentVerification } from "./govKycService.ts";
import { handleAuthRoutes } from "./authRoutes.ts";
import { findCredentialByEmail, insertCredential, upsertCustomerProfileRow } from "./authStore.ts";
import { hashPassword, verifyPassword } from "./passwordHash.ts";
import {
  createSessionCookieHeader,
  getHeader,
  getSessionSecret,
  hmacSha256Hex,
  missingSessionSecretResponse,
  readVerifiedSessionUserId,
  unauthorizedResponse,
  verifyOwnerRequest,
} from "./sessionCookies.ts";

export interface ApiRequestInput {
  method: string;
  pathname: string;
  searchParams: URLSearchParams;
  headers: Record<string, string | undefined>;
  body: any;
  env?: RuntimeEnv;
  onBroadcast?: (message: RealtimeEvent) => void;
  pendingBroadcasts?: Promise<void>[];
}

export interface ApiResponseOutput {
  status: number;
  headers?: Record<string, string>;
  body: any;
}

async function logActivity(
  input: ApiRequestInput,
  caller: { uid: string | null; isOwner: boolean },
  result: ApiResponseOutput,
  body: unknown
): Promise<void> {
  const userId = caller.uid || result.body?.user?.id || null;
  const role = caller.isOwner
    ? "admin"
    : marketplaceDb.getUserById(userId || "")?.role || "guest";
  await recordActivity(input.env, {
    userId, role, method: input.method.toUpperCase(), path: input.pathname, status: result.status, body,
  });
}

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

  // Sign-in, sign-up, OTP and owner session routes live in their own module.
  const authBody =
    input.pathname === "/api/auth/oauth/google/callback"
      ? { code: searchParams.get("code") || "" }
      : body;
  const authResult = await handleAuthRoutes({
    method: input.method,
    pathname: input.pathname,
    headers: input.headers,
    body: authBody,
    env: input.env,
  });
  if (authResult) {
    await marketplaceDb.flushPendingSave();
    await logActivity(input, caller, authResult, null);
    return { ...authResult, body: redact(caller, input.pathname, authResult.body) };
  }

  const pendingBroadcasts: Promise<void>[] = [];
  const result = await routeApiRequest({ ...input, body, searchParams, pendingBroadcasts });
  await Promise.allSettled(pendingBroadcasts);
  await logActivity(input, caller, result, body);
  return { ...result, body: redact(caller, input.pathname, result.body) };
}

async function routeApiRequest(input: ApiRequestInput): Promise<ApiResponseOutput> {
  const { method, pathname, searchParams, headers, body, env, onBroadcast } = input;
  const upperMethod = method.toUpperCase();
  const broadcast = (type: Exclude<RealtimeEvent["type"], "ping">, data: any) => {
    onBroadcast?.({ type, data } as RealtimeEvent);
    const publish = publishRealtimeEvent(env, { type, data });
    if (input.pendingBroadcasts) {
      input.pendingBroadcasts.push(publish);
    } else {
      void publish;
    }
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
        realtimeWebSocket: true,
        database: isDatabaseConfigured(env) ? "cloudflare-d1" : "local-json",
        authStorage: isDatabaseConfigured(env) ? "cloudflare-d1" : "unconfigured",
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

  if (upperMethod === "GET" && pathname === "/api/realtime/config") {
    return { status: 200, body: getRealtimeSettings(env) };
  }

  // --- Public Storefront Templates & Images ---
  if (upperMethod === "GET" && pathname === "/api/storefront") {
    return { status: 200, body: marketplaceDb.getStorefront() };
  }

  // --- Onboarding Registrations & Multi-Shop Supplier Activation ---
  if (upperMethod === "POST" && pathname === "/api/suppliers/register") {
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const b = body || {};
    const cleanShopName = String(b.shopName || "").trim();
    const cleanOwnerName = String(b.ownerName || "").trim();
    const cleanPhone = String(b.phone || "").trim();
    const cleanEmail = String(b.email || "").trim().toLowerCase();
    const cleanPassword = String(b.password || "");
    const cleanAddress = String(b.address || "").trim();
    const cleanCity = String(b.city || "").trim();
    const cleanPin = String(b.pinCode || "").trim();
    const phoneDigitsOnly = cleanPhone.replace(/\D/g, "");

    if (!cleanShopName || cleanShopName.length < 2) {
      return { status: 400, body: { error: "Please enter a valid shop name." } };
    }
    if (!cleanOwnerName || cleanOwnerName.length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{2,}$/.test(cleanOwnerName)) {
      return { status: 400, body: { error: "Enter the shopkeeper's real full name exactly as on their Aadhaar card." } };
    }
    if (phoneDigitsOnly.length < 10) {
      return { status: 400, body: { error: "Please enter a valid 10-digit mobile number." } };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { status: 400, body: { error: "Unverified or invalid email address. Please enter a valid shopkeeper email." } };
    }
    if (cleanPassword.length < 6) {
      return { status: 400, body: { error: "Shopkeeper password must be at least 6 characters." } };
    }
    if (!cleanAddress || !cleanCity || !/^\d{6}$/.test(cleanPin)) {
      return { status: 400, body: { error: "Valid store address, city, and 6-digit PIN code are required." } };
    }

    const db = resolveDatabase(env);
    if (db) {
      const existingCred = await findCredentialByEmail(db, cleanEmail);
      if (existingCred) {
        const ok = await verifyPassword(cleanPassword, existingCred.passwordHash);
        if (!ok) {
          return {
            status: 409,
            body: { error: "Wrong password for this registered email. Please enter the correct password or use another email." },
          };
        }
      }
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
        shopName: cleanShopName,
        ownerName: cleanOwnerName,
        phone: cleanPhone,
        email: cleanEmail,
        address: cleanAddress,
        city: cleanCity,
        state: b.state || "Telangana",
        pinCode: cleanPin,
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
    if (db) {
      const existingCred = await findCredentialByEmail(db, cleanEmail);
      if (!existingCred) {
        const passwordHash = await hashPassword(cleanPassword);
        await insertCredential(db, {
          id: supplier.userId,
          email: cleanEmail,
          phone: cleanPhone,
          fullName: cleanOwnerName,
          passwordHash,
          emailVerified: true,
          phoneVerified: false,
          authProvider: "email",
        });
      }
      await upsertCustomerProfileRow(db, {
        userId: supplier.userId,
        email: cleanEmail,
        phone: cleanPhone,
        fullName: cleanOwnerName,
        emailVerified: true,
        phoneVerified: false,
      });
    }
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
    const cleanRiderName = String(b.fullName || "").trim();
    const cleanRiderEmail = String(b.email || "").trim().toLowerCase();
    const cleanRiderPassword = String(b.password || "");
    if (!cleanRiderName || cleanRiderName.length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{2,}$/.test(cleanRiderName)) {
      return {
        status: 400,
        body: { error: "Enter the delivery partner's real full name exactly as on their Aadhaar card." },
      };
    }
    if (!cleanRiderEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanRiderEmail)) {
      return { status: 400, body: { error: "Unverified or invalid email address. Please enter a valid delivery partner email." } };
    }
    if (cleanRiderPassword.length < 6) {
      return { status: 400, body: { error: "Password must be at least 6 characters." } };
    }
    const vehicleType =
      b.vehicleType === "bike" || b.vehicleType === "bicycle" ? b.vehicleType : "ev_scooter";
    const validation = validateRiderDocuments({
      fullName: cleanRiderName,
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
    const riderDb = resolveDatabase(env);
    if (riderDb) {
      const existingCred = await findCredentialByEmail(riderDb, cleanRiderEmail);
      if (existingCred) {
        const ok = await verifyPassword(cleanRiderPassword, existingCred.passwordHash);
        if (!ok) {
          return {
            status: 409,
            body: { error: "Wrong password for this registered email. Please enter the correct password or use another email." },
          };
        }
      }
    }
    const createdRider = marketplaceDb.registerRider(
      {
        userId: b.userId,
        fullName: cleanRiderName,
        phone: String(b.phone).trim(),
        email: cleanRiderEmail,
        vehicleType,
        vehicleNumber: validation.normalizedVehicle,
        drivingLicense: validation.normalizedDl,
        aadhaarNumber: validation.maskedAadhaar,
      },
      env
    );
    if (riderDb) {
      const existingCred = await findCredentialByEmail(riderDb, cleanRiderEmail);
      if (!existingCred) {
        const passwordHash = await hashPassword(cleanRiderPassword);
        await insertCredential(riderDb, {
          id: createdRider.userId,
          email: cleanRiderEmail,
          phone: String(b.phone).trim(),
          fullName: cleanRiderName,
          passwordHash,
          emailVerified: true,
          phoneVerified: false,
          authProvider: "email",
        });
      }
      await upsertCustomerProfileRow(riderDb, {
        userId: createdRider.userId,
        email: cleanRiderEmail,
        phone: String(b.phone).trim(),
        fullName: cleanRiderName,
        emailVerified: true,
        phoneVerified: false,
      });
    }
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

  if (upperMethod === "GET" && pathname === "/api/availability") {
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    const pinCode = String(searchParams.get("pinCode") || "").trim();
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
    const refLat = hasCoords ? lat : 17.4475;
    const refLng = hasCoords ? lng : 78.3912;

    const nearby = marketplaceDb.getNearbySuppliers(refLat, refLng);
    const openDeliverable = nearby.filter((s) => s.isOpen && s.isDeliverable);
    const serviceAreas = marketplaceDb.getServiceAreas();
    const activePinArea = pinCode
      ? serviceAreas.find((a) => a.isActive && a.pinCode === pinCode)
      : undefined;
    const onlineVerifiedRiders = marketplaceDb
      .getRiders()
      .filter((r) => r.isOnline && r.isVerified);

    const pinServiceable = !pinCode || Boolean(activePinArea) || openDeliverable.length > 0;
    const shopsAvailable = openDeliverable.length > 0;
    const deliveryPartnersAvailable = onlineVerifiedRiders.length > 0;
    const serviceable = pinServiceable && shopsAvailable && deliveryPartnersAvailable;

    let message = "Fast 5–10 min delivery is available at your location.";
    if (!pinServiceable) {
      message = `Delivery is not yet available for PIN code ${pinCode}.`;
    } else if (!shopsAvailable) {
      message = "No open partner stores deliver to this location right now.";
    } else if (!deliveryPartnersAvailable) {
      message = "Stores are open, but no delivery partners are currently online for this area.";
    }

    return {
      status: 200,
      body: {
        serviceable,
        pinServiceable,
        shopsAvailable,
        deliveryPartnersAvailable,
        availableRiderCount: onlineVerifiedRiders.length,
        deliverableSupplierIds: openDeliverable.map((s) => s.id),
        nearestDeliveryMins: openDeliverable[0]?.estimatedDeliveryMins ?? null,
        pinCode: pinCode || null,
        lat: refLat,
        lng: refLng,
        message,
      },
    };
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

    const { razorpayPaymentId, razorpayOrderId, razorpaySignature } = body || {};
    const keyId = readEnv("RAZORPAY_KEY_ID", env);
    const keySecret = readEnv("RAZORPAY_KEY_SECRET", env);
    const liveMode = Boolean(
      keyId && !keyId.includes("YourKeyHere") && keySecret && !keySecret.includes("YourSecretKeyHere")
    );
    let paymentId = `pay_sb_${crypto.randomUUID().slice(0, 12)}`; // test mode only: no money moves

    if (liveMode) {
      const rejected = (error: string) => ({ status: 402, body: { success: false, error } });
      if (!razorpayPaymentId || !razorpayOrderId || !razorpaySignature) return rejected("Payment is required.");
      const expected = await hmacSha256Hex(keySecret!, `${razorpayOrderId}|${razorpayPaymentId}`);
      if (expected !== razorpaySignature) return rejected("Payment verification failed.");

      // The amount paid must match the server's own prices, not the browser's.
      let due = 2000; // delivery charge in paise
      for (const item of items) {
        const prod = marketplaceDb.getProductById(item.productId);
        if (!prod) return rejected("A product is no longer available.");
        due += Math.round(prod.price * 100) * Number(item.quantity);
      }
      const rzpRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}`, {
        headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
      });
      const rzpOrder = (await rzpRes.json()) as { amount?: number };
      if (!rzpRes.ok || rzpOrder.amount !== due) return rejected("Paid amount does not match the order total.");

      // One payment buys one order. Checked after the last await so two requests cannot both pass.
      if (marketplaceDb.getOrders().some((o) => (o as any).paymentId === razorpayPaymentId)) {
        return rejected("This payment has already been used.");
      }
      paymentId = razorpayPaymentId;
    }

    const result = marketplaceDb.createPrepaidOrder(
      {
        userId: userId || "usr-cust-1",
        customerName: customerName || "Aarav Sharma",
        customerPhone: customerPhone || "+91 98765 43210",
        supplierId,
        deliveryAddress,
        items,
        paymentMethod: paymentMethod || "upi",
        razorpayPaymentId: paymentId,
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
        razorpayPaymentId: paymentId,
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
  if (upperMethod === "GET" && pathname === "/api/export-schema-sql") {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    return { status: 200, body: { delegatedToNodeOrFallback: true } };
  }

  return { status: 404, body: { error: "API route not found." } };
}
