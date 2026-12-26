import type {
  User,
  CustomerAddress,
  SupplierProfile,
  DeliveryPartner,
  Category,
  Product,
  Order,
  RiderEarning,
  SupplierPenalty,
  CustomerComplaint,
  ServiceArea,
  StorefrontConfig,
  HeroTemplateSlide,
  CustomerFavorites,
  UserRole,
} from "../types/marketplace";

async function adminRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || "Access Denied. You are not authorized.");
  }
  return data as T;
}

export async function fetchMe() {
  const res = await fetch("/api/auth/me", { credentials: "include" });
  return (await res.json()) as {
    authenticated?: boolean;
    user: User | null;
    activeRole: Exclude<UserRole, "admin">;
    supplierProfile: SupplierProfile | null;
    supplierShops?: SupplierProfile[];
    riderProfile: DeliveryPartner | null;
  };
}

export async function logoutSession() {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
}

export async function switchUserRole(role: Exclude<UserRole, "admin">) {
  const res = await fetch("/api/auth/switch-role", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
  return await res.json();
}

export async function loginOwnerWithSupabase(email: string, password: string) {
  const res = await fetch("/api/owner/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.authorized) {
    return { authorized: false as const, error: (data as { error?: string }).error || "Access Denied. You are not authorized." };
  }
  return { authorized: true as const, user: data.user as User };
}

export async function logoutOwnerSession() {
  await fetch("/api/owner/logout", {
    method: "POST",
    credentials: "include",
  });
}

export async function verifyOwnerAdminSession(accessToken?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const res = await fetch("/api/owner/verify", {
    method: "POST",
    credentials: "include",
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.authorized) {
    return { authorized: false as const, error: (data as { error?: string }).error || "Access Denied. You are not authorized." };
  }
  return { authorized: true as const, user: data.user as User };
}

export async function fetchStorefront() {
  const res = await fetch("/api/storefront");
  return (await res.json()) as StorefrontConfig;
}

export async function fetchCategories() {
  const res = await fetch("/api/categories");
  return (await res.json()) as Category[];
}

export async function fetchProducts(params?: {
  categoryId?: string;
  supplierId?: string;
  search?: string;
  activeOnly?: boolean;
}) {
  const query = new URLSearchParams();
  if (params?.categoryId) query.set("categoryId", params.categoryId);
  if (params?.supplierId) query.set("supplierId", params.supplierId);
  if (params?.search) query.set("search", params.search);
  if (params?.activeOnly) query.set("activeOnly", "true");

  const res = await fetch(`/api/products?${query.toString()}`);
  return (await res.json()) as Product[];
}

export async function fetchSuppliersNearby(lat: number, lng: number) {
  const res = await fetch(`/api/suppliers/nearby?lat=${lat}&lng=${lng}`);
  return (await res.json()) as Array<
    SupplierProfile & { distanceKm: number; isDeliverable: boolean; estimatedDeliveryMins: number }
  >;
}

export async function fetchServiceAreas() {
  const res = await fetch("/api/service-areas");
  return (await res.json()) as ServiceArea[];
}

export async function fetchAddresses(userId?: string) {
  const res = await fetch(`/api/customer/addresses${userId ? `?userId=${userId}` : ""}`);
  return (await res.json()) as CustomerAddress[];
}

export async function createAddress(address: Partial<CustomerAddress>) {
  const res = await fetch("/api/customer/addresses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(address),
  });
  return (await res.json()) as CustomerAddress;
}

export async function fetchCustomerFavorites(userId?: string) {
  const res = await fetch(`/api/customer/favorites${userId ? `?userId=${encodeURIComponent(userId)}` : ""}`);
  return (await res.json()) as CustomerFavorites;
}

export async function toggleCustomerFavorite(
  userId: string,
  kind: "product" | "supplier",
  targetId: string
) {
  const res = await fetch("/api/customer/favorites/toggle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, kind, targetId }),
  });
  return (await res.json()) as CustomerFavorites;
}

export async function checkoutPrepaidOrder(data: {
  userId: string;
  customerName: string;
  customerPhone: string;
  supplierId: string;
  deliveryAddress: CustomerAddress;
  items: Array<{ productId: string; quantity: number }>;
  paymentMethod: "upi" | "card" | "netbanking";
}) {
  const res = await fetch("/api/orders/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return (await res.json()) as { success: boolean; order?: Order; error?: string; razorpayPaymentId?: string };
}

export async function fetchOrders(params?: { userId?: string; supplierId?: string; riderId?: string }) {
  const query = new URLSearchParams();
  if (params?.userId) query.set("userId", params.userId);
  if (params?.supplierId) query.set("supplierId", params.supplierId);
  if (params?.riderId) query.set("riderId", params.riderId);

  const res = await fetch(`/api/orders?${query.toString()}`);
  return (await res.json()) as Order[];
}

// Supplier API calls
export async function supplierOrderAction(orderId: string, action: string, reason?: string) {
  const res = await fetch(`/api/supplier/orders/${orderId}/action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, reason }),
  });
  return (await res.json()) as { success?: boolean; order?: Order; error?: string };
}

export async function saveSupplierProduct(product: Partial<Product>) {
  const res = await fetch("/api/supplier/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });
  return (await res.json()) as Product;
}

export async function toggleProductStock(id: string, isActive: boolean, availableStock?: number) {
  const res = await fetch(`/api/supplier/products/${id}/toggle-stock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isActive, availableStock }),
  });
  return (await res.json()) as Product;
}

export async function toggleSupplierStore(supplierId: string, isOpen: boolean) {
  const res = await fetch("/api/supplier/store-status", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ supplierId, isOpen }),
  });
  return (await res.json()) as SupplierProfile;
}

export async function fetchSupplierShops(params: { userId?: string; supplierId?: string }) {
  const q = new URLSearchParams();
  if (params.userId) q.set("userId", params.userId);
  if (params.supplierId) q.set("supplierId", params.supplierId);
  const res = await fetch(`/api/supplier/shops?${q.toString()}`);
  return (await res.json()) as { shops: SupplierProfile[] };
}

export async function createSupplierShop(data: Record<string, unknown>) {
  const res = await fetch("/api/supplier/shops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return (await res.json()) as { success?: boolean; supplier?: SupplierProfile; error?: string };
}

export async function updateSupplierShop(id: string, data: Partial<SupplierProfile> & { userId?: string }) {
  const res = await fetch(`/api/supplier/shops/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return (await res.json()) as { success?: boolean; supplier?: SupplierProfile; error?: string };
}

export async function deleteSupplierShop(id: string, userId?: string) {
  const q = userId ? `?userId=${encodeURIComponent(userId)}` : "";
  const res = await fetch(`/api/supplier/shops/${id}${q}`, {
    method: "DELETE",
  });
  return (await res.json()) as { success?: boolean; removedId?: string; removedName?: string; error?: string };
}

export async function fetchSupplierPenalties(supplierId?: string) {
  const res = await fetch(`/api/supplier/penalties${supplierId ? `?supplierId=${supplierId}` : ""}`);
  return (await res.json()) as SupplierPenalty[];
}

export async function disputeSupplierPenalty(penaltyId: string, reason: string) {
  const res = await fetch(`/api/supplier/penalties/${penaltyId}/dispute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
  return (await res.json()) as { penalty?: SupplierPenalty; error?: string };
}

// Rider API calls
export async function fetchRiderActiveJob(riderId?: string) {
  const res = await fetch(`/api/rider/active-job${riderId ? `?riderId=${riderId}` : ""}`);
  return (await res.json()) as { rider: DeliveryPartner; activeOrder: Order | null };
}

export async function toggleRiderStatus(riderId: string, isOnline: boolean) {
  const res = await fetch("/api/rider/toggle-status", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ riderId, isOnline }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || "Unable to update duty status.");
  }
  return data as DeliveryPartner;
}

export async function resubmitRiderDetails(payload: {
  riderId: string;
  fullName?: string;
  phone?: string;
  vehicleType?: DeliveryPartner["vehicleType"];
  vehicleNumber: string;
  drivingLicense: string;
  aadhaarNumber: string;
}): Promise<{ success: boolean; rider?: DeliveryPartner; error?: string }> {
  const res = await fetch("/api/rider/resubmit", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      success: false,
      error: (data as { error?: string }).error || "Could not resubmit details.",
    };
  }
  return {
    success: true,
    rider: (data as { rider?: DeliveryPartner }).rider,
  };
}

export async function riderOrderAction(
  orderId: string,
  action: string,
  otpInput?: string,
  stopId?: string
) {
  const res = await fetch(`/api/rider/orders/${orderId}/action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, otpInput, stopId }),
  });
  return (await res.json()) as { success?: boolean; order?: Order; error?: string };
}

export async function fetchRiderEarnings(riderId?: string) {
  const res = await fetch(`/api/rider/earnings${riderId ? `?riderId=${riderId}` : ""}`);
  return (await res.json()) as { earnings: RiderEarning[]; totalDeliveries: number; pendingBalance: number };
}

// Customer Complaints
export async function fetchComplaints(userId?: string) {
  const res = await fetch(`/api/complaints${userId ? `?userId=${userId}` : ""}`);
  return (await res.json()) as CustomerComplaint[];
}

export async function createComplaint(data: {
  userId: string;
  userName: string;
  orderId?: string;
  orderNumber?: string;
  category: CustomerComplaint["category"];
  subject: string;
  message: string;
}) {
  const res = await fetch("/api/complaints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return (await res.json()) as CustomerComplaint;
}

// --- Protected Owner Admin API calls (verified by backend via Firebase ID Token) ---
export interface AdminTablesSnapshot {
  metrics: {
    totalCustomers: number;
    totalSuppliers: number;
    totalRiders: number;
    totalOrders: number;
    activeOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalGmv: number;
    platformDeliveryRevenue: number;
    riderEarningsTotal: number;
    penaltiesCollected: number;
    totalRefunds: number;
  };
  storefront: StorefrontConfig;
  categories: Category[];
  products: Product[];
  suppliers: SupplierProfile[];
  riders: DeliveryPartner[];
  orders: Order[];
  users: User[];
  penalties: SupplierPenalty[];
  complaints: CustomerComplaint[];
  serviceAreas: ServiceArea[];
  riderEarnings: RiderEarning[];
}

export function fetchAdminMetrics() {
  return adminRequest<AdminTablesSnapshot["metrics"]>("/api/admin/metrics");
}

export function fetchAdminTables() {
  return adminRequest<AdminTablesSnapshot>("/api/admin/tables");
}

// Storefront Templates & Images
export function updateAdminStorefront(patch: Partial<StorefrontConfig>) {
  return adminRequest<StorefrontConfig>("/api/admin/storefront", {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export function saveAdminHeroSlide(slide: Partial<HeroTemplateSlide>) {
  const url = slide.id ? `/api/admin/templates/slides/${slide.id}` : "/api/admin/templates/slides";
  return adminRequest<HeroTemplateSlide>(url, {
    method: slide.id ? "PUT" : "POST",
    body: JSON.stringify(slide),
  });
}

export function deleteAdminHeroSlide(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/templates/slides/${id}`, {
    method: "DELETE",
  });
}

export function resetAdminStorefront() {
  return adminRequest<StorefrontConfig>("/api/admin/templates/reset", { method: "POST" });
}

// Categories
export function saveAdminCategory(category: Partial<Category>) {
  const url = category.id ? `/api/categories/${category.id}` : "/api/categories";
  return adminRequest<Category>(url, {
    method: category.id ? "PUT" : "POST",
    body: JSON.stringify(category),
  });
}

export function deleteAdminCategory(catId: string) {
  return adminRequest<{ success: boolean }>(`/api/categories/${catId}`, { method: "DELETE" });
}

// Products
export function saveAdminProduct(product: Partial<Product>) {
  const url = product.id ? `/api/admin/products/${product.id}` : "/api/admin/products";
  return adminRequest<Product>(url, {
    method: product.id ? "PUT" : "POST",
    body: JSON.stringify(product),
  });
}

export function deleteAdminProduct(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/products/${id}`, { method: "DELETE" });
}

// Suppliers
export function saveAdminSupplier(supplier: Partial<SupplierProfile>) {
  const url = supplier.id ? `/api/admin/suppliers/${supplier.id}` : "/api/admin/suppliers";
  return adminRequest<SupplierProfile>(url, {
    method: supplier.id ? "PUT" : "POST",
    body: JSON.stringify(supplier),
  });
}

export function deleteAdminSupplier(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/suppliers/${id}`, { method: "DELETE" });
}

// Riders
export function saveAdminRider(rider: Partial<DeliveryPartner>) {
  const url = rider.id ? `/api/admin/riders/${rider.id}` : "/api/admin/riders";
  return adminRequest<DeliveryPartner>(url, {
    method: rider.id ? "PUT" : "POST",
    body: JSON.stringify(rider),
  });
}

export function deleteAdminRider(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/riders/${id}`, { method: "DELETE" });
}

export function verifyAdminRider(
  riderId: string,
  decision: "approved" | "rejected" | "pending",
  notes?: string
) {
  return adminRequest<{ success: boolean; rider: DeliveryPartner }>(
    `/api/admin/riders/${riderId}/verify`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision, notes }),
    }
  );
}

export function runAdminRiderGovVerify(riderId: string, dob?: string) {
  return adminRequest<{
    success: boolean;
    rider: DeliveryPartner;
    govVerification: NonNullable<DeliveryPartner["govVerification"]>;
  }>(`/api/admin/riders/${riderId}/gov-verify`, {
    method: "POST",
    body: JSON.stringify(dob ? { dob } : {}),
  });
}

// Orders
export function updateAdminOrder(id: string, patch: Partial<Order>) {
  return adminRequest<Order>(`/api/admin/orders/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export function deleteAdminOrder(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/orders/${id}`, { method: "DELETE" });
}

// Users
export function saveAdminUser(user: Partial<User>) {
  const url = user.id ? `/api/admin/users/${user.id}` : "/api/admin/users";
  return adminRequest<User>(url, {
    method: user.id ? "PUT" : "POST",
    body: JSON.stringify(user),
  });
}

export function deleteAdminUser(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/users/${id}`, { method: "DELETE" });
}

// Penalties
export function reviewAdminPenalty(penaltyId: string, decision: "waived" | "settled") {
  return adminRequest<{ penalty?: SupplierPenalty }>(`/api/admin/penalties/${penaltyId}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
}

export function updateAdminPenalty(id: string, patch: Partial<SupplierPenalty>) {
  return adminRequest<SupplierPenalty>(`/api/admin/penalties/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export function deleteAdminPenalty(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/penalties/${id}`, { method: "DELETE" });
}

// Complaints
export function updateComplaintStatus(complaintId: string, status: CustomerComplaint["status"], notes?: string) {
  return adminRequest<CustomerComplaint>(`/api/admin/complaints/${complaintId}`, {
    method: "PATCH",
    body: JSON.stringify({ status, notes }),
  });
}

export function deleteAdminComplaint(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/complaints/${id}`, { method: "DELETE" });
}

// Service Areas
export function saveAdminServiceArea(area: Partial<ServiceArea>) {
  const url = area.id ? `/api/admin/service-areas/${area.id}` : "/api/admin/service-areas";
  return adminRequest<ServiceArea>(url, {
    method: area.id ? "PUT" : "POST",
    body: JSON.stringify(area),
  });
}

export function deleteAdminServiceArea(id: string) {
  return adminRequest<{ success: boolean }>(`/api/admin/service-areas/${id}`, { method: "DELETE" });
}

export async function exportSupabaseSql() {
  const res = await fetch("/api/export-supabase-sql", { credentials: "include" });
  if (!res.ok) {
    throw new Error("Access Denied. You are not authorized.");
  }
  return await res.blob();
}
