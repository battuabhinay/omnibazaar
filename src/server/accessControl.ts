import { marketplaceDb } from "./marketplaceDb.ts";

type Json = any;
export interface Caller { uid: string | null; isOwner: boolean }
const deny = (status: number, error: string) => ({ status, body: { success: false, error } });

export function ownsShop(uid: string | null, shopId: unknown): boolean {
  if (!uid || typeof shopId !== "string") return false;
  const shop = marketplaceDb.getSupplierById(shopId);
  if (!shop) return false;
  if (shop.userId === uid) return true;
  // Mirrors /api/auth/me: seeded shops are linked by verified email or phone.
  const user = marketplaceDb.getUserById(uid);
  const email = String(user?.email || "").trim().toLowerCase();
  const phone = String(user?.phone || "").replace(/\D/g, "").slice(-10);
  return Boolean(
    (email && String(shop.email || "").trim().toLowerCase() === email) ||
    (phone.length === 10 && shop.phone.replace(/\D/g, "").slice(-10) === phone)
  );
}
const ownsRider = (uid: string, id: unknown) =>
  typeof id === "string" && marketplaceDb.getRiderById(id)?.userId === uid;

function canSeeOrder(c: Caller, o: Json): boolean {
  if (c.isOwner) return true;
  if (!c.uid || !o) return false;
  return o.userId === c.uid || ownsRider(c.uid, o.deliveryPartnerId) ||
    ownsShop(c.uid, o.supplierId) || Boolean(o.pickupStops?.some((s: Json) => ownsShop(c.uid, s.supplierId)));
}

/** Runs before the routes. Returns a response to block, or null to continue. */
export function authorize(c: Caller, method: string, path: string, query: URLSearchParams, body: Json) {
  if (path === "/api/auth/switch-role") return deny(403, "Role switching is disabled.");

  const isPrivate =
    /^\/api\/(orders|customer|complaints|supplier\/|rider\/)/.test(path) ||
    path === "/api/riders/register" || path === "/api/suppliers/register";
  if (!isPrivate) return null;
  if (c.isOwner) return null;
  const uid = c.uid;
  // Signed-out visitors get empty lists, so screens that load them on start-up don't crash.
  if (!uid && method === "GET") {
    if (/^\/api\/(orders|complaints|customer\/addresses|supplier\/penalties)$/.test(path)) return { status: 200, body: [] };
    if (path === "/api/customer/favorites") return { status: 200, body: marketplaceDb.getFavorites("signed-out") };
  }
  if (!uid) return deny(401, "Please sign in to continue.");

  // Never trust a user ID sent by the browser.
  if (query.has("userId")) query.set("userId", uid);
  if (body && typeof body === "object") body.userId = uid;
  if (path.startsWith("/api/customer/") || (path === "/api/complaints" && method === "GET")) query.set("userId", uid);

  const forbidden = deny(403, "You do not have access to this record.");
  const id = (re: RegExp) => path.match(re)?.[1];
  let m: string | undefined;

  if ((m = id(/^\/api\/supplier\/shops\/([^/]+)$/))) return ownsShop(uid, m) ? null : forbidden;
  if (path === "/api/supplier/shops" && method === "POST" && body?.parentSupplierId && !ownsShop(uid, body.parentSupplierId)) return forbidden;
  if (path === "/api/supplier/store-status") return ownsShop(uid, body?.supplierId) ? null : forbidden;
  if ((m = id(/^\/api\/supplier\/products\/([^/]+)/))) return ownsShop(uid, marketplaceDb.getProductById(m)?.supplierId) ? null : forbidden;
  if (path === "/api/supplier/products") {
    const existing = body?.id ? marketplaceDb.getProductById(body.id) : undefined;
    return ownsShop(uid, body?.supplierId) && (!existing || ownsShop(uid, existing.supplierId)) ? null : forbidden;
  }
  if ((m = id(/^\/api\/supplier\/orders\/([^/]+)\/action$/))) {
    const order: Json = marketplaceDb.getOrderById(m);
    return ownsShop(uid, order?.supplierId) ? null : forbidden;
  }
  if ((m = id(/^\/api\/supplier\/penalties\/([^/]+)\/dispute$/))) {
    const penalty = marketplaceDb.getSupplierPenalties().find((p) => p.id === m);
    return ownsShop(uid, penalty?.supplierId) ? null : forbidden;
  }
  if (path === "/api/rider/active-job" || path === "/api/rider/earnings") return ownsRider(uid, query.get("riderId")) ? null : forbidden;
  if (path === "/api/rider/toggle-status") return ownsRider(uid, body?.riderId) ? null : forbidden;
  if ((m = id(/^\/api\/rider\/orders\/([^/]+)\/action$/))) {
    const order: Json = marketplaceDb.getOrderById(m);
    return ownsRider(uid, order?.deliveryPartnerId) ? null : forbidden;
  }
  return null;
}

// The delivery OTP proves handover, so only the customer may see it.
function hideOtp(c: Caller, o: Json) {
  if (!o || o.userId === c.uid || c.isOwner) return o;
  const { deliveryOtp: _otp, ...rest } = o;
  return rest;
}
const publicShop = (c: Caller, s: Json) => {
  if (c.isOwner || ownsShop(c.uid, s?.id)) return s;
  const { email: _e, onboardingPaymentId: _p, ...rest } = s;
  return rest;
};

/** Runs after the routes: drops records and fields the caller must not see. */
export function redact(c: Caller, path: string, body: Json): Json {
  if (!body) return body;
  if (path === "/api/orders" && Array.isArray(body)) return body.filter((o) => canSeeOrder(c, o)).map((o) => hideOtp(c, o));
  if (/^\/api\/orders\/(?!checkout)/.test(path) && body.id) return canSeeOrder(c, body) ? hideOtp(c, body) : { error: "Order not found." };
  if (path === "/api/supplier/penalties" && Array.isArray(body)) return body.filter((p) => c.isOwner || ownsShop(c.uid, p.supplierId));
  if (body.activeOrder) return { ...body, activeOrder: hideOtp(c, body.activeOrder) };
  if (body.order && path !== "/api/orders/checkout") return { ...body, order: hideOtp(c, body.order) };
  if (path === "/api/suppliers" || path === "/api/suppliers/nearby") {
    return Array.isArray(body) ? body.map((s) => (s.supplier ? { ...s, supplier: publicShop(c, s.supplier) } : publicShop(c, s))) : body;
  }
  if (/^\/api\/suppliers\/[^/]+$/.test(path) && body.id) return publicShop(c, body);
  if (path === "/api/supplier/shops" && body.shops) return { ...body, shops: body.shops.map((s: Json) => publicShop(c, s)) };
  return body;
}
