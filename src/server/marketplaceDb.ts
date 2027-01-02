import type { RuntimeEnv } from "./runtimeEnv.ts";
import { loadStateRow, resolveDatabase, saveStateRow } from "./sqlDatabase.ts";
import {
  MANDATORY_CATEGORIES,
  INITIAL_SERVICE_AREAS,
  INITIAL_SUPPLIERS,
  INITIAL_PRODUCTS,
  CROSS_STORE_COMPARISON_PRODUCTS,
  INITIAL_STOREFRONT_CONFIG,
} from "../data/marketplaceCatalog.ts";
import { CATALOG_PRODUCTS } from "../data/catalogProducts.ts";
import { OPEN_FOOD_FACTS_PRODUCTS } from "../data/openFoodFactsProducts.ts";
import type {
  User,
  CustomerAddress,
  SupplierProfile,
  DeliveryPartner,
  Category,
  Product,
  Order,
  OrderItem,
  OrderPickupStop,
  RiderEarning,
  SupplierPenalty,
  SupplierSettlement,
  CustomerComplaint,
  ServiceArea,
  OrderStatus,
  HeroTemplateSlide,
  StorefrontConfig,
  CustomerFavorites,
  RiderVerificationStatus,
  GovVerificationSummary,
} from "../types/marketplace.ts";
import { getEffectiveRiderStatus, maskAadhaarNumber } from "../lib/riderVerification.ts";

export interface MarketplaceDatabaseState {
  users: User[];
  addresses: CustomerAddress[];
  suppliers: SupplierProfile[];
  riders: DeliveryPartner[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  riderEarnings: RiderEarning[];
  supplierPenalties: SupplierPenalty[];
  settlements: SupplierSettlement[];
  complaints: CustomerComplaint[];
  serviceAreas: ServiceArea[];
  platformDeliveryRevenue: number;
  storefront: StorefrontConfig;
  customerFavoritesByUser?: Record<string, { productIds: string[]; supplierIds: string[] }>;
  catalogBootstrapped?: boolean;
  multiStoreComparisonSeeded?: boolean;
  catalogV2Seeded?: boolean;
  catalogRestored?: boolean;
  openFoodFactsSeeded?: boolean;
}

export interface LocalFilePersistenceAdapter {
  read: () => string | null;
  write: (json: string) => void;
}

export function sanitizeSafeImageUrl(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/src/assets/") || trimmed.startsWith("/assets/") || trimmed.startsWith("/images/")) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 1_500_000) {
    return trimmed;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes(":")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function cloneDefaultStorefront(): StorefrontConfig {
  return {
    ...INITIAL_STOREFRONT_CONFIG,
    heroSlides: INITIAL_STOREFRONT_CONFIG.heroSlides.map((s) => ({ ...s })),
  };
}

class MarketplaceDatabase {
  private state: MarketplaceDatabaseState;
  private hydrated = false;
  private hydrationPromise: Promise<void> | null = null;
  private pendingSavePromise: Promise<void> | null = null;
  private fileAdapter: LocalFilePersistenceAdapter | null = null;

  constructor() {
    this.state = this.buildDefaultSeedState();
  }

  public setFileAdapter(adapter: LocalFilePersistenceAdapter) {
    this.fileAdapter = adapter;
    try {
      const raw = adapter.read();
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MarketplaceDatabaseState>;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          this.state = this.normalizeLoadedState(parsed);
        }
      }
    } catch (e) {
      console.warn("Could not read local database snapshot, keeping defaults:", e);
    }
  }

  private buildDefaultSeedState(): MarketplaceDatabaseState {
    const defaultUsers: User[] = [
      {
        id: "usr-cust-1",
        role: "customer",
        phone: "+91 98765 43210",
        fullName: "Aarav Sharma",
        email: "aarav.sharma@example.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active",
      },
      {
        id: "usr-supp-1",
        role: "supplier",
        phone: "+91 98480 12345",
        fullName: "Rameshwar Reddy",
        email: "farmdirect.hyd@gmail.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active",
      },
      {
        id: "usr-supp-2",
        role: "supplier",
        phone: "+91 98201 67890",
        fullName: "Ananya Deshmukh",
        email: "dailycrest.bakery@gmail.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active",
      },
      {
        id: "usr-rider-1",
        role: "delivery",
        phone: "+91 99887 76655",
        fullName: "Suresh Kumar",
        email: "suresh.rider@omnibazaar.in",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active",
      },
      {
        id: "usr-admin-1",
        role: "admin",
        phone: "+91 90000 00001",
        fullName: "Marketplace Operations Admin",
        email: "hq@omnibazaar.in",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active",
      },
    ];

    const defaultAddresses: CustomerAddress[] = [
      {
        id: "addr-1",
        userId: "usr-cust-1",
        label: "Home",
        recipientName: "Aarav Sharma",
        phone: "+91 98765 43210",
        addressLine1: "Flat 402, Sai Balaji Residency, Madhapur",
        addressLine2: "Beside Cafe Coffee Day",
        landmark: "Near Durgam Cheruvu Metro",
        city: "Hyderabad",
        state: "Telangana",
        pinCode: "500081",
        lat: 17.4475,
        lng: 78.3912,
        isDefault: true,
      },
      {
        id: "addr-2",
        userId: "usr-cust-1",
        label: "Work",
        recipientName: "Aarav Sharma",
        phone: "+91 98765 43210",
        addressLine1: "Mindspace Cyberabad Building 12B, 6th Floor",
        addressLine2: "Hitec City",
        landmark: "Opposite Inorbit Mall",
        city: "Hyderabad",
        state: "Telangana",
        pinCode: "500081",
        lat: 17.4435,
        lng: 78.3820,
        isDefault: false,
      },
    ];

    const defaultRiders: DeliveryPartner[] = [
      {
        id: "rider-101",
        userId: "usr-rider-1",
        fullName: "Suresh Kumar",
        phone: "+91 99887 76655",
        vehicleType: "ev_scooter",
        vehicleNumber: "TS 09 EQ 4421",
        drivingLicense: "TS-0920200049102",
        aadhaarNumber: "XXXX-XXXX-9142",
        isOnline: true,
        isVerified: true,
        activeOrderId: null,
        currentLat: 17.4480,
        currentLng: 78.3895,
        totalDeliveries: 48,
        pendingBalance: 480,
        createdAt: "2025-01-10T08:00:00.000Z",
      },
    ];

    return {
      users: defaultUsers,
      addresses: defaultAddresses,
      suppliers: INITIAL_SUPPLIERS.map((s) => ({ ...s })),
      riders: defaultRiders,
      categories: MANDATORY_CATEGORIES.map((c) => ({ ...c, subcategories: [...c.subcategories] })),
      products: [
        ...INITIAL_PRODUCTS,
        ...CROSS_STORE_COMPARISON_PRODUCTS,
        ...CATALOG_PRODUCTS,
        ...OPEN_FOOD_FACTS_PRODUCTS,
      ].map((p) => ({
        ...p,
        imageUrls: [...p.imageUrls],
      })),
      orders: [],
      riderEarnings: [],
      supplierPenalties: [],
      settlements: [],
      complaints: [],
      serviceAreas: INITIAL_SERVICE_AREAS.map((a) => ({ ...a })),
      platformDeliveryRevenue: 0,
      storefront: cloneDefaultStorefront(),
      customerFavoritesByUser: {},
      catalogBootstrapped: true,
      multiStoreComparisonSeeded: true,
      catalogV2Seeded: true,
      catalogRestored: true,
      openFoodFactsSeeded: true,
    };
  }

  private normalizeLoadedState(parsed: Partial<MarketplaceDatabaseState>): MarketplaceDatabaseState {
    const defaults = this.buildDefaultSeedState();
    const state: MarketplaceDatabaseState = {
      users: Array.isArray(parsed.users) ? parsed.users : defaults.users,
      addresses: Array.isArray(parsed.addresses) ? parsed.addresses : defaults.addresses,
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : defaults.suppliers,
      riders: Array.isArray(parsed.riders) ? parsed.riders : defaults.riders,
      categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      riderEarnings: Array.isArray(parsed.riderEarnings) ? parsed.riderEarnings : [],
      supplierPenalties: Array.isArray(parsed.supplierPenalties) ? parsed.supplierPenalties : [],
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
      complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
      serviceAreas: Array.isArray(parsed.serviceAreas) ? parsed.serviceAreas : defaults.serviceAreas,
      platformDeliveryRevenue:
        typeof parsed.platformDeliveryRevenue === "number" ? parsed.platformDeliveryRevenue : 0,
      storefront:
        parsed.storefront && Array.isArray(parsed.storefront.heroSlides)
          ? {
              ...defaults.storefront,
              ...parsed.storefront,
              mainBannerImageUrl:
                typeof parsed.storefront.mainBannerImageUrl === "string" &&
                parsed.storefront.mainBannerImageUrl.trim()
                  ? parsed.storefront.mainBannerImageUrl.trim()
                  : defaults.storefront.mainBannerImageUrl,
              showMainBanner:
                parsed.storefront.showMainBanner !== undefined
                  ? Boolean(parsed.storefront.showMainBanner)
                  : true,
            }
          : defaults.storefront,
      customerFavoritesByUser:
        parsed.customerFavoritesByUser && typeof parsed.customerFavoritesByUser === "object"
          ? parsed.customerFavoritesByUser
          : {},
      catalogBootstrapped: Boolean(parsed.catalogBootstrapped),
      multiStoreComparisonSeeded: Boolean(parsed.multiStoreComparisonSeeded),
      catalogV2Seeded: Boolean(parsed.catalogV2Seeded),
      catalogRestored: Boolean(parsed.catalogRestored),
      openFoodFactsSeeded: Boolean(parsed.openFoodFactsSeeded),
    };

    // Add the expanded catalogue once, so later Admin edits and deletes are kept
    if (!state.catalogV2Seeded) {
      const known = new Set(state.products.map((p) => p.id));
      state.products.push(...CATALOG_PRODUCTS.filter((p) => !known.has(p.id)).map((p) => ({ ...p })));
      state.catalogV2Seeded = true;
    }

    // Migrate pre-bootstrap snapshots once without overwriting subsequent Admin edits/deletes
    if (!state.catalogBootstrapped) {
      for (const seedProd of INITIAL_PRODUCTS) {
        if (!state.products.some((p) => p.id === seedProd.id)) {
          state.products.push({ ...seedProd });
        }
      }
      state.catalogBootstrapped = true;
    }

    if (!state.multiStoreComparisonSeeded) {
      for (const compProd of CROSS_STORE_COMPARISON_PRODUCTS) {
        if (!state.products.some((p) => p.id === compProd.id)) {
          state.products.push({ ...compProd });
        }
      }
      state.multiStoreComparisonSeeded = true;
    }

    // One-time repair: put back any built-in product missing from the stored snapshot.
    if (!state.catalogRestored) {
      const known = new Set(state.products.map((p) => p.id));
      for (const p of [...INITIAL_PRODUCTS, ...CROSS_STORE_COMPARISON_PRODUCTS, ...CATALOG_PRODUCTS]) {
        if (!known.has(p.id)) state.products.push({ ...p, imageUrls: [...p.imageUrls] });
      }
      state.catalogRestored = true;
    }

    // Add curated Open Food Facts India products once without overwriting later Admin edits
    if (!state.openFoodFactsSeeded) {
      const known = new Set(state.products.map((p) => p.id));
      for (const p of OPEN_FOOD_FACTS_PRODUCTS) {
        if (!known.has(p.id)) state.products.push({ ...p, imageUrls: [...p.imageUrls] });
      }
      state.openFoodFactsSeeded = true;
    }

    return state;
  }

  public async ensureHydrated(env?: RuntimeEnv): Promise<void> {
    if (!resolveDatabase(env)) {
      this.hydrated = true;
      return;
    }
    // Workers keep no durable per-isolate memory between requests, and promises
    // created in one request cannot be awaited in another (1101 cross-request error).
    const isServerless =
      Boolean(env?.DB) ||
      Boolean(env?.CF_PAGES) ||
      (typeof process !== "undefined" && Boolean(process.env?.VERCEL));
    if (isServerless) {
      await this.hydrateFromDatabase(env);
      return;
    }
    if (this.hydrated) return;
    if (this.hydrationPromise) {
      return this.hydrationPromise;
    }
    this.hydrationPromise = this.hydrateFromDatabase(env).finally(() => {
      this.hydrationPromise = null;
    });
    return this.hydrationPromise;
  }

  public async hydrateFromDatabase(env?: RuntimeEnv): Promise<void> {
    const db = resolveDatabase(env);
    if (!db) {
      this.hydrated = true;
      return;
    }
    const result = await loadStateRow(db);
    if (!result.ok) {
      // Transient read error: keep the in-memory state instead of overwriting with defaults.
      return;
    }
    if (result.payload) {
      try {
        const parsed = JSON.parse(result.payload) as Partial<MarketplaceDatabaseState>;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          this.state = this.normalizeLoadedState(parsed);
          this.hydrated = true;
          return;
        }
      } catch (e) {
        console.warn("Stored state row could not be parsed; reseeding defaults:", e);
      }
    }
    // First run against an empty database: persist the seed (or migrated JSON) snapshot.
    await saveStateRow(db, JSON.stringify(this.state));
    this.hydrated = true;
  }

  public async flushPendingSave(): Promise<void> {
    if (this.pendingSavePromise) {
      await this.pendingSavePromise;
    }
  }

  public save(env?: RuntimeEnv) {
    const db = resolveDatabase(env);
    if (db) {
      const syncPromise = saveStateRow(db, JSON.stringify(this.state)).then(() => undefined);
      this.pendingSavePromise = syncPromise.finally(() => {
        if (this.pendingSavePromise === syncPromise) {
          this.pendingSavePromise = null;
        }
      });
      return;
    }
    // No database binding (unit tests / offline preview): fall back to the JSON snapshot file.
    if (this.fileAdapter) {
      try {
        this.fileAdapter.write(JSON.stringify(this.state, null, 2));
      } catch (e) {
        console.error("Failed to write local database file:", e);
      }
    }
  }

  // --- Storefront Templates & Images ---
  public getStorefront(): StorefrontConfig {
    return this.state.storefront;
  }

  public updateStorefront(patch: Partial<StorefrontConfig>, env?: RuntimeEnv): StorefrontConfig {
    const curr = this.state.storefront;
    this.state.storefront = {
      ...curr,
      brandName: typeof patch.brandName === "string" && patch.brandName.trim() ? patch.brandName.trim() : curr.brandName,
      mainBannerImageUrl:
        typeof patch.mainBannerImageUrl === "string"
          ? sanitizeSafeImageUrl(patch.mainBannerImageUrl, curr.mainBannerImageUrl || "/images/omni-bazaar-hero.jpg")
          : curr.mainBannerImageUrl,
      showMainBanner:
        patch.showMainBanner !== undefined
          ? Boolean(patch.showMainBanner)
          : curr.showMainBanner !== false,
      allEssentialsImageUrl: patch.allEssentialsImageUrl
        ? sanitizeSafeImageUrl(patch.allEssentialsImageUrl, curr.allEssentialsImageUrl)
        : curr.allEssentialsImageUrl,
      deliveryPromiseText:
        typeof patch.deliveryPromiseText === "string" && patch.deliveryPromiseText.trim()
          ? patch.deliveryPromiseText.trim()
          : curr.deliveryPromiseText,
      footerBrandText:
        typeof patch.footerBrandText === "string" && patch.footerBrandText.trim()
          ? patch.footerBrandText.trim()
          : curr.footerBrandText,
      heroSlides: Array.isArray(patch.heroSlides)
        ? patch.heroSlides.map((s, idx) => ({
            ...s,
            imageUrl: sanitizeSafeImageUrl(s.imageUrl, INITIAL_STOREFRONT_CONFIG.allEssentialsImageUrl),
            displayOrder: Number(s.displayOrder) || idx + 1,
          }))
        : curr.heroSlides,
      supportPhone:
        typeof patch.supportPhone === "string"
          ? patch.supportPhone.trim()
          : curr.supportPhone,
      supportTollFree:
        typeof patch.supportTollFree === "string"
          ? patch.supportTollFree.trim()
          : curr.supportTollFree,
      supportEmail:
        typeof patch.supportEmail === "string"
          ? patch.supportEmail.trim()
          : curr.supportEmail,
      supportAddress:
        typeof patch.supportAddress === "string"
          ? patch.supportAddress.trim()
          : curr.supportAddress,
      supportHours:
        typeof patch.supportHours === "string"
          ? patch.supportHours.trim()
          : curr.supportHours,
    };
    this.save(env);
    return this.state.storefront;
  }

  public saveHeroSlide(slide: Partial<HeroTemplateSlide>, env?: RuntimeEnv): HeroTemplateSlide {
    const slides = this.state.storefront.heroSlides;
    const cleanImage = sanitizeSafeImageUrl(
      slide.imageUrl,
      "/src/assets/images/hero_marketplace_showcase_1798112285958.jpg"
    );
    if (slide.id) {
      const idx = slides.findIndex((s) => s.id === slide.id);
      if (idx >= 0) {
        slides[idx] = {
          ...slides[idx],
          ...slide,
          imageUrl: cleanImage,
          categoryId: slide.categoryId === "" ? null : slide.categoryId ?? slides[idx].categoryId,
          displayOrder: slide.displayOrder !== undefined ? Number(slide.displayOrder) : slides[idx].displayOrder,
        };
        slides.sort((a, b) => a.displayOrder - b.displayOrder);
        this.save(env);
        return slides[idx];
      }
    }

    const newSlide: HeroTemplateSlide = {
      id: `slide-${Date.now()}`,
      label: slide.label?.trim() || "Featured Showcase",
      eyebrow: slide.eyebrow?.trim() || "Neighbourhood Concierge",
      title: slide.title?.trim() || "Curated Seasonal Collection",
      subtitle: slide.subtitle?.trim() || "Delivered fresh from verified neighborhood partners.",
      imageUrl: cleanImage,
      ctaLabel: slide.ctaLabel?.trim() || "Explore Collection",
      categoryId: slide.categoryId && slide.categoryId !== "" ? slide.categoryId : null,
      isActive: slide.isActive !== undefined ? Boolean(slide.isActive) : true,
      displayOrder: slide.displayOrder !== undefined ? Number(slide.displayOrder) : slides.length + 1,
      bgColor: slide.bgColor || undefined,
      eyebrowColor: slide.eyebrowColor || undefined,
      textColor: slide.textColor || undefined,
      ctaBgColor: slide.ctaBgColor || undefined,
      ctaTextColor: slide.ctaTextColor || undefined,
      discountText: slide.discountText?.trim() || "",
      discountBgColor: slide.discountBgColor || undefined,
    };
    slides.push(newSlide);
    slides.sort((a, b) => a.displayOrder - b.displayOrder);
    this.save(env);
    return newSlide;
  }

  public deleteHeroSlide(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.storefront.heroSlides.length;
    this.state.storefront.heroSlides = this.state.storefront.heroSlides.filter((s) => s.id !== id);
    this.save(env);
    return this.state.storefront.heroSlides.length < initialLen;
  }

  public resetStorefront(env?: RuntimeEnv): StorefrontConfig {
    this.state.storefront = cloneDefaultStorefront();
    this.save(env);
    return this.state.storefront;
  }

  // --- Users ---
  public getUsers(): User[] {
    return this.state.users;
  }

  public getUserById(id: string): User | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  public getUserByRole(role: User["role"]): User | undefined {
    return this.state.users.find((u) => u.role === role);
  }

  public upsertAuthenticatedUser(
    params: {
      fullName: string;
      email?: string;
      phone?: string;
      role?: User["role"];
      avatarUrl?: string;
    },
    env?: RuntimeEnv
  ): User {
    const cleanPhone = (params.phone || "").trim();
    const cleanPhoneDigits = cleanPhone.replace(/\D/g, "").slice(-10);
    const cleanEmail = (params.email || "").trim().toLowerCase();
    const existing = this.state.users.find((u) => {
      const uEmail = (u.email || "").trim().toLowerCase();
      const uDigits = (u.phone || "").replace(/\D/g, "").slice(-10);
      return (
        (cleanEmail && uEmail === cleanEmail) ||
        (cleanPhoneDigits.length === 10 && uDigits === cleanPhoneDigits)
      );
    });

    if (existing) {
      if (params.fullName && params.fullName.trim() && !params.fullName.startsWith("Omnibazaar ")) {
        existing.fullName = params.fullName.trim();
      }
      if (cleanEmail && !existing.email) existing.email = cleanEmail;
      if (cleanPhone && (!existing.phone || existing.phone.length < 10)) existing.phone = cleanPhone;
      if (params.avatarUrl) existing.avatarUrl = sanitizeSafeImageUrl(params.avatarUrl, "");
      // Upgrade role when a returning supplier/delivery partner signs in, never downgrade
      if (params.role && params.role !== "customer" && existing.role === "customer") {
        existing.role = params.role;
      }
      this.save(env);
      return existing;
    }

    const newUser: User = {
      id: `usr-${Date.now()}`,
      role: params.role || "customer",
      phone: cleanPhone || `+91 ${Math.floor(7000000000 + Math.random() * 2999999999)}`,
      fullName: params.fullName || "Omnibazaar Shopper",
      email: cleanEmail || undefined,
      avatarUrl: params.avatarUrl ? sanitizeSafeImageUrl(params.avatarUrl, "") : undefined,
      createdAt: new Date().toISOString(),
      status: "active",
    };
    this.state.users.push(newUser);
    this.save(env);
    return newUser;
  }

  public saveUserAdmin(user: Partial<User>, env?: RuntimeEnv): User {
    if (user.id) {
      const idx = this.state.users.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        this.state.users[idx] = {
          ...this.state.users[idx],
          ...user,
          avatarUrl: user.avatarUrl !== undefined
            ? sanitizeSafeImageUrl(user.avatarUrl, "")
            : this.state.users[idx].avatarUrl,
        };
        this.save(env);
        return this.state.users[idx];
      }
    }
    const created: User = {
      id: `usr-${Date.now()}`,
      role: user.role && ["customer", "supplier", "delivery", "admin"].includes(user.role) ? user.role : "customer",
      phone: user.phone || "+91 90000 00000",
      fullName: user.fullName || "Marketplace Member",
      email: user.email?.trim().toLowerCase() || undefined,
      avatarUrl: user.avatarUrl ? sanitizeSafeImageUrl(user.avatarUrl, "") : undefined,
      createdAt: new Date().toISOString(),
      status: user.status === "suspended" ? "suspended" : "active",
    };
    this.state.users.push(created);
    this.save(env);
    return created;
  }

  public deleteUser(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.users.length;
    this.state.users = this.state.users.filter((u) => u.id !== id);
    this.save(env);
    return this.state.users.length < initialLen;
  }

  // --- Addresses ---
  public getAddresses(userId: string): CustomerAddress[] {
    return this.state.addresses.filter((a) => a.userId === userId);
  }

  public addAddress(address: Omit<CustomerAddress, "id">, env?: RuntimeEnv): CustomerAddress {
    const newAddr: CustomerAddress = {
      ...address,
      id: `addr-${Date.now()}`,
    };
    if (newAddr.isDefault) {
      this.state.addresses.forEach((a) => {
        if (a.userId === newAddr.userId) a.isDefault = false;
      });
    }
    this.state.addresses.push(newAddr);
    this.save(env);
    return newAddr;
  }

  // --- Customer Favorites (Favorite Items & Favorite Shops) ---
  public getFavorites(userId: string): CustomerFavorites {
    const key = userId || "usr-cust-1";
    const map = this.state.customerFavoritesByUser || {};
    const entry = map[key];
    return {
      userId: key,
      productIds: Array.isArray(entry?.productIds) ? [...entry.productIds] : [],
      supplierIds: Array.isArray(entry?.supplierIds) ? [...entry.supplierIds] : [],
    };
  }

  public toggleFavorite(
    userId: string,
    kind: "product" | "supplier",
    targetId: string,
    env?: RuntimeEnv
  ): CustomerFavorites {
    const key = userId || "usr-cust-1";
    if (!this.state.customerFavoritesByUser) {
      this.state.customerFavoritesByUser = {};
    }
    const curr = this.state.customerFavoritesByUser[key] || { productIds: [], supplierIds: [] };
    if (kind === "product") {
      curr.productIds = curr.productIds.includes(targetId)
        ? curr.productIds.filter((id) => id !== targetId)
        : [...curr.productIds, targetId];
    } else {
      curr.supplierIds = curr.supplierIds.includes(targetId)
        ? curr.supplierIds.filter((id) => id !== targetId)
        : [...curr.supplierIds, targetId];
    }
    this.state.customerFavoritesByUser[key] = curr;
    this.save(env);
    return this.getFavorites(key);
  }

  // --- Categories ---
  public getCategories(): Category[] {
    return [...this.state.categories].sort((a, b) => a.displayOrder - b.displayOrder);
  }

  public saveCategory(category: Partial<Category> & { name: string }, env?: RuntimeEnv): Category {
    const cleanImage = sanitizeSafeImageUrl(
      category.imageUrl,
      "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"
    );
    const cleanSlug =
      (category.slug || category.name)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || `cat-${Date.now()}`;

    if (category.id) {
      const idx = this.state.categories.findIndex((c) => c.id === category.id);
      if (idx >= 0) {
        this.state.categories[idx] = {
          ...this.state.categories[idx],
          ...category,
          slug: cleanSlug,
          imageUrl: cleanImage,
          displayOrder:
            category.displayOrder !== undefined
              ? Number(category.displayOrder)
              : this.state.categories[idx].displayOrder,
          subcategories: Array.isArray(category.subcategories)
            ? category.subcategories
            : this.state.categories[idx].subcategories,
        };
        this.save(env);
        return this.state.categories[idx];
      }
    }

    const created: Category = {
      id: category.id || `cat-${Date.now()}`,
      name: category.name.trim(),
      slug: cleanSlug,
      iconName: category.iconName || "ShoppingBag",
      imageUrl: cleanImage,
      isActive: category.isActive !== undefined ? Boolean(category.isActive) : true,
      displayOrder:
        category.displayOrder !== undefined
          ? Number(category.displayOrder)
          : this.state.categories.length + 1,
      subcategories:
        Array.isArray(category.subcategories) && category.subcategories.length > 0
          ? category.subcategories
          : ["Daily Essentials"],
      bgColor: category.bgColor || undefined,
      textColor: category.textColor || undefined,
      borderColor: category.borderColor || undefined,
      buttonSize: category.buttonSize || "md",
      discountText: category.discountText?.trim() || "",
      discountBgColor: category.discountBgColor || undefined,
    };
    this.state.categories.push(created);
    this.save(env);
    return created;
  }

  public deleteCategory(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.categories.length;
    this.state.categories = this.state.categories.filter((c) => c.id !== id);
    this.save(env);
    return this.state.categories.length < initialLen;
  }

  // --- Products ---
  public getProducts(filters?: {
    categoryId?: string;
    supplierId?: string;
    search?: string;
    isActiveOnly?: boolean;
  }): Product[] {
    let result = [...this.state.products];
    if (filters?.categoryId) {
      result = result.filter((p) => p.categoryId === filters.categoryId);
    }
    if (filters?.supplierId) {
      result = result.filter((p) => p.supplierId === filters.supplierId);
    }
    if (filters?.isActiveOnly) {
      result = result.filter((p) => p.isActive && p.availableStock > 0);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    return result;
  }

  public getProductById(id: string): Product | undefined {
    return this.state.products.find((p) => p.id === id);
  }

  public saveProduct(
    product: Partial<Product> & { name: string; price: number; supplierId: string },
    env?: RuntimeEnv
  ): Product {
    const cleanImages =
      Array.isArray(product.imageUrls) && product.imageUrls.length > 0
        ? product.imageUrls
            .map((u) => sanitizeSafeImageUrl(u, ""))
            .filter(Boolean)
        : undefined;

    if (product.id) {
      const idx = this.state.products.findIndex((p) => p.id === product.id);
      if (idx >= 0) {
        this.state.products[idx] = {
          ...this.state.products[idx],
          ...product,
          price: Number(product.price),
          mrp: product.mrp !== undefined ? Number(product.mrp) : this.state.products[idx].mrp,
          availableStock:
            product.availableStock !== undefined
              ? Number(product.availableStock)
              : this.state.products[idx].availableStock,
          imageUrls:
            cleanImages && cleanImages.length > 0
              ? cleanImages
              : this.state.products[idx].imageUrls,
        };
        this.save(env);
        return this.state.products[idx];
      }
    }

    const newProd: Product = {
      id: `prod-${Date.now()}`,
      categoryId: product.categoryId || this.state.categories[0]?.id || "cat-1",
      subcategoryId: product.subcategoryId || "",
      name: product.name.trim(),
      brand: product.brand?.trim() || "Local Shop Brand",
      description: product.description?.trim() || "Fresh neighborhood product",
      imageUrls:
        cleanImages && cleanImages.length > 0
          ? cleanImages
          : ["/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"],
      mrp: Number(product.mrp || product.price),
      price: Number(product.price),
      unit: product.unit || "1 unit",
      netQuantity: product.netQuantity || product.unit || "1 unit",
      fssaiLicense: product.fssaiLicense || "",
      countryOfOrigin: product.countryOfOrigin || "India",
      isActive: product.isActive !== undefined ? Boolean(product.isActive) : true,
      isApproved: product.isApproved !== undefined ? Boolean(product.isApproved) : true,
      supplierId: product.supplierId || this.state.suppliers[0]?.id || "supp-101",
      availableStock: product.availableStock !== undefined ? Number(product.availableStock) : 20,
      createdAt: new Date().toISOString(),
    };
    this.state.products.push(newProd);
    this.save(env);
    return newProd;
  }

  public deleteProduct(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.products.length;
    this.state.products = this.state.products.filter((p) => p.id !== id);
    this.save(env);
    return this.state.products.length < initialLen;
  }

  // --- Suppliers & Location Matching ---
  public getSuppliers(): SupplierProfile[] {
    return this.state.suppliers;
  }

  public getSupplierById(id: string): SupplierProfile | undefined {
    return this.state.suppliers.find((s) => s.id === id);
  }

  public getSupplierByUserId(userId: string): SupplierProfile | undefined {
    return this.state.suppliers.find((s) => s.userId === userId);
  }

  public getSuppliersByUserId(userId: string): SupplierProfile[] {
    return this.state.suppliers.filter((s) => s.userId === userId);
  }

  public updateSupplier(
    supplier: Partial<SupplierProfile> & { id: string },
    env?: RuntimeEnv
  ): SupplierProfile | undefined {
    const idx = this.state.suppliers.findIndex((s) => s.id === supplier.id);
    if (idx >= 0) {
      this.state.suppliers[idx] = {
        ...this.state.suppliers[idx],
        ...supplier,
        bannerUrl:
          supplier.bannerUrl !== undefined
            ? sanitizeSafeImageUrl(supplier.bannerUrl, this.state.suppliers[idx].bannerUrl || "")
            : this.state.suppliers[idx].bannerUrl,
      };
      this.save(env);
      return this.state.suppliers[idx];
    }
    return undefined;
  }

  public saveSupplierAdmin(supplier: Partial<SupplierProfile>, env?: RuntimeEnv): SupplierProfile {
    if (supplier.id) {
      const updated = this.updateSupplier(supplier as Partial<SupplierProfile> & { id: string }, env);
      if (updated) return updated;
    }
    const created: SupplierProfile = {
      id: `supp-${Date.now()}`,
      userId: supplier.userId || "usr-supp-1",
      shopName: supplier.shopName?.trim() || "Partner Store",
      ownerName: supplier.ownerName?.trim() || "Store Owner",
      phone: supplier.phone || "+91 98000 00000",
      email: supplier.email,
      address: supplier.address || "Neighbourhood Hub",
      city: supplier.city || "Hyderabad",
      state: supplier.state || "Telangana",
      pinCode: supplier.pinCode || "500081",
      lat: Number(supplier.lat) || 17.4475,
      lng: Number(supplier.lng) || 78.3912,
      deliveryRadiusKm: Number(supplier.deliveryRadiusKm) || 5,
      isOpen: supplier.isOpen !== undefined ? Boolean(supplier.isOpen) : true,
      isVerified: supplier.isVerified !== undefined ? Boolean(supplier.isVerified) : true,
      rating: Number(supplier.rating) || 4.8,
      totalRatings: Number(supplier.totalRatings) || 1,
      fssaiNumber: supplier.fssaiNumber || "PENDING",
      gstinNumber: supplier.gstinNumber || "PENDING",
      tradeLicenseNumber: supplier.tradeLicenseNumber || "PENDING",
      preparationTimeMins: Number(supplier.preparationTimeMins) || 5,
      bannerUrl: sanitizeSafeImageUrl(
        supplier.bannerUrl,
        "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"
      ),
      categories: Array.isArray(supplier.categories) ? supplier.categories : ["Grocery"],
      createdAt: new Date().toISOString(),
    };
    this.state.suppliers.push(created);
    this.save(env);
    return created;
  }

  public deleteSupplier(id: string, env?: RuntimeEnv, removeProducts = false): boolean {
    const initialLen = this.state.suppliers.length;
    this.state.suppliers = this.state.suppliers.filter((s) => s.id !== id);
    if (removeProducts && this.state.suppliers.length < initialLen) {
      this.state.products = this.state.products.filter((p) => p.supplierId !== id);
    }
    this.save(env);
    return this.state.suppliers.length < initialLen;
  }

  public getNearbySuppliers(lat: number, lng: number) {
    return this.state.suppliers
      .map((supp) => {
        const distanceKm = calculateDistanceKm(lat, lng, supp.lat, supp.lng);
        const isDeliverable = distanceKm <= supp.deliveryRadiusKm;
        const estimatedDeliveryMins = Math.min(
          25,
          Math.max(5, Math.round(supp.preparationTimeMins + distanceKm * 2))
        );
        return {
          ...supp,
          distanceKm,
          isDeliverable,
          estimatedDeliveryMins,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  // --- Delivery Partners (Riders) ---
  public getRiders(): DeliveryPartner[] {
    return this.state.riders;
  }

  public getRiderById(id: string): DeliveryPartner | undefined {
    return this.state.riders.find((r) => r.id === id);
  }

  public getRiderByUserId(userId: string): DeliveryPartner | undefined {
    return this.state.riders.find((r) => r.userId === userId);
  }

  public updateRider(
    rider: Partial<DeliveryPartner> & { id: string },
    env?: RuntimeEnv
  ): DeliveryPartner | undefined {
    const idx = this.state.riders.findIndex((r) => r.id === rider.id);
    if (idx >= 0) {
      this.state.riders[idx] = { ...this.state.riders[idx], ...rider };
      this.save(env);
      return this.state.riders[idx];
    }
    return undefined;
  }

  public saveRiderAdmin(rider: Partial<DeliveryPartner>, env?: RuntimeEnv): DeliveryPartner {
    const maskedAadhaar = rider.aadhaarNumber !== undefined ? maskAadhaarNumber(rider.aadhaarNumber) : undefined;
    if (rider.id) {
      const existing = this.getRiderById(rider.id);
      if (existing) {
        const nextStatus: RiderVerificationStatus =
          rider.verificationStatus ||
          (rider.isVerified !== undefined
            ? rider.isVerified
              ? "approved"
              : "pending"
            : getEffectiveRiderStatus(existing));
        const nextIsVerified = nextStatus === "approved";
        const updated = this.updateRider(
          {
            ...rider,
            id: existing.id,
            ...(maskedAadhaar !== undefined ? { aadhaarNumber: maskedAadhaar || existing.aadhaarNumber } : {}),
            verificationStatus: nextStatus,
            isVerified: nextIsVerified,
            isOnline: nextIsVerified ? (rider.isOnline !== undefined ? Boolean(rider.isOnline) : existing.isOnline) : false,
          },
          env
        );
        if (updated) return updated;
      }
    }
    const status: RiderVerificationStatus =
      rider.verificationStatus || (rider.isVerified === false ? "pending" : "approved");
    const isVerified = status === "approved";
    const created: DeliveryPartner = {
      id: `rider-${Date.now()}`,
      userId: rider.userId || "usr-rider-1",
      fullName: rider.fullName?.trim() || "Delivery Rider",
      phone: rider.phone || "+91 99000 00000",
      vehicleType: rider.vehicleType || "ev_scooter",
      vehicleNumber: rider.vehicleNumber || "TS 09 EV 0001",
      drivingLicense: rider.drivingLicense || "PENDING",
      aadhaarNumber: maskedAadhaar || "XXXX-XXXX-0000",
      isOnline: isVerified && rider.isOnline !== undefined ? Boolean(rider.isOnline) : false,
      isVerified,
      verificationStatus: status,
      verificationNotes: rider.verificationNotes || "",
      verifiedAt: isVerified ? new Date().toISOString() : undefined,
      activeOrderId: rider.activeOrderId ?? null,
      currentLat: Number(rider.currentLat) || 17.448,
      currentLng: Number(rider.currentLng) || 78.3895,
      totalDeliveries: Number(rider.totalDeliveries) || 0,
      pendingBalance: Number(rider.pendingBalance) || 0,
      createdAt: new Date().toISOString(),
    };
    this.state.riders.push(created);
    this.save(env);
    return created;
  }

  public verifyRiderAdmin(
    id: string,
    decision: RiderVerificationStatus,
    notes: string | undefined,
    verifiedBy: string,
    env?: RuntimeEnv
  ): DeliveryPartner | undefined {
    const existing = this.getRiderById(id);
    if (!existing) return undefined;
    const now = new Date().toISOString();
    const cleanedNotes = String(notes || "").trim();
    const patch: Partial<DeliveryPartner> & { id: string } = {
      id: existing.id,
      verificationStatus: decision,
      isVerified: decision === "approved",
      verificationNotes: cleanedNotes,
      verifiedBy,
      verifiedAt: decision === "pending" ? undefined : now,
      ...(decision !== "approved" ? { isOnline: false } : {}),
    };
    return this.updateRider(patch, env);
  }

  public resubmitRiderDetails(
    id: string,
    updates: {
      fullName?: string;
      phone?: string;
      vehicleType?: DeliveryPartner["vehicleType"];
      vehicleNumber: string;
      drivingLicense: string;
      aadhaarNumber: string;
    },
    env?: RuntimeEnv
  ): DeliveryPartner | undefined {
    const existing = this.getRiderById(id);
    if (!existing) return undefined;
    const masked = maskAadhaarNumber(updates.aadhaarNumber) || existing.aadhaarNumber;
    return this.updateRider(
      {
        id: existing.id,
        fullName: updates.fullName?.trim() || existing.fullName,
        phone: updates.phone?.trim() || existing.phone,
        vehicleType: updates.vehicleType || existing.vehicleType,
        vehicleNumber: updates.vehicleNumber.trim().toUpperCase(),
        drivingLicense: updates.drivingLicense.trim().toUpperCase(),
        aadhaarNumber: masked,
        verificationStatus: "pending",
        isVerified: false,
        isOnline: false,
        verificationNotes: "",
        verifiedAt: undefined,
        verifiedBy: undefined,
        govVerification: undefined,
        resubmittedAt: new Date().toISOString(),
      },
      env
    );
  }

  public applyGovVerificationResult(
    id: string,
    summary: GovVerificationSummary,
    env?: RuntimeEnv
  ): DeliveryPartner | undefined {
    const existing = this.getRiderById(id);
    if (!existing) return undefined;
    const now = summary.checkedAt || new Date().toISOString();
    if (summary.overallStatus === "approved") {
      return this.updateRider(
        {
          id: existing.id,
          verificationStatus: "approved",
          isVerified: true,
          verificationNotes: summary.summary,
          verifiedBy: `gov-kyc:${summary.provider}`,
          verifiedAt: now,
          govVerification: summary,
        },
        env
      );
    }
    if (summary.overallStatus === "rejected") {
      return this.updateRider(
        {
          id: existing.id,
          verificationStatus: "rejected",
          isVerified: false,
          isOnline: false,
          verificationNotes: summary.summary,
          verifiedBy: `gov-kyc:${summary.provider}`,
          verifiedAt: now,
          govVerification: summary,
        },
        env
      );
    }
    return this.updateRider(
      {
        id: existing.id,
        govVerification: summary,
        ...(existing.verificationStatus === "pending" || !existing.isVerified
          ? { isOnline: false, isVerified: false }
          : {}),
      },
      env
    );
  }

  public deleteRider(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.riders.length;
    this.state.riders = this.state.riders.filter((r) => r.id !== id);
    this.save(env);
    return this.state.riders.length < initialLen;
  }

  public registerSupplier(
    params: {
      userId?: string;
      shopName: string;
      ownerName: string;
      phone: string;
      email?: string;
      address: string;
      city: string;
      state: string;
      pinCode: string;
      fssaiNumber: string;
      gstinNumber: string;
      tradeLicenseNumber: string;
      deliveryRadiusKm?: number;
      bannerUrl?: string;
      categories?: string[];
      onboardingPaid?: boolean;
      onboardingPaymentId?: string;
      onboardingFeePaid?: number;
    },
    env?: RuntimeEnv
  ): SupplierProfile {
    const existingUser = params.userId ? this.getUserById(params.userId) : undefined;
    const user =
      existingUser ||
      this.upsertAuthenticatedUser(
        {
          fullName: params.ownerName,
          phone: params.phone,
          email: params.email,
          role: "supplier",
        },
        env
      );

    const newSupplier: SupplierProfile = {
      id: `supp-${Date.now()}`,
      userId: user.id,
      shopName: params.shopName.trim(),
      ownerName: params.ownerName.trim(),
      phone: params.phone,
      email: params.email,
      address: params.address,
      city: params.city,
      state: params.state,
      pinCode: params.pinCode,
      lat: 17.4475 + (Math.random() - 0.5) * 0.015,
      lng: 78.3912 + (Math.random() - 0.5) * 0.015,
      deliveryRadiusKm: params.deliveryRadiusKm || 5.0,
      isOpen: true,
      isVerified: true,
      rating: 4.9,
      totalRatings: 1,
      fssaiNumber: params.fssaiNumber,
      gstinNumber: params.gstinNumber,
      tradeLicenseNumber: params.tradeLicenseNumber,
      preparationTimeMins: 5,
      bannerUrl: sanitizeSafeImageUrl(
        params.bannerUrl,
        "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"
      ),
      categories:
        Array.isArray(params.categories) && params.categories.length > 0
          ? params.categories
          : ["Grocery", "Fruits", "Vegetables", "Household & Kitchen"],
      onboardingPaid: params.onboardingPaid !== undefined ? Boolean(params.onboardingPaid) : true,
      onboardingPaymentId: params.onboardingPaymentId,
      onboardingFeePaid: params.onboardingFeePaid !== undefined ? Number(params.onboardingFeePaid) : 499,
      createdAt: new Date().toISOString(),
    };

    this.state.suppliers.push(newSupplier);
    this.save(env);
    return newSupplier;
  }

  public registerRider(
    params: {
      userId?: string;
      fullName: string;
      phone: string;
      email?: string;
      vehicleType: DeliveryPartner["vehicleType"];
      vehicleNumber: string;
      drivingLicense: string;
      aadhaarNumber: string;
    },
    env?: RuntimeEnv
  ): DeliveryPartner {
    // Attach to the signed-in account; a typed phone number must not select someone else's.
    const user =
      (params.userId ? this.getUserById(params.userId) : undefined) ||
      this.upsertAuthenticatedUser(
        { fullName: params.fullName, phone: params.phone, email: params.email, role: "delivery" },
        env
      );

    const newRider: DeliveryPartner = {
      id: `rider-${Date.now()}`,
      userId: user.id,
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      vehicleType: params.vehicleType,
      vehicleNumber: params.vehicleNumber.trim().toUpperCase(),
      drivingLicense: params.drivingLicense.trim().toUpperCase(),
      aadhaarNumber: maskAadhaarNumber(params.aadhaarNumber) || "XXXX-XXXX-0000",
      isOnline: false,
      isVerified: false,
      verificationStatus: "pending",
      verificationNotes: "",
      activeOrderId: null,
      currentLat: 17.4480,
      currentLng: 78.3895,
      totalDeliveries: 0,
      pendingBalance: 0,
      createdAt: new Date().toISOString(),
    };

    this.state.riders.push(newRider);
    this.save(env);
    return newRider;
  }

  // --- Orders & Prepaid Lifecycle ---
  public getOrders(filters?: {
    userId?: string;
    supplierId?: string;
    deliveryPartnerId?: string;
    status?: OrderStatus;
  }): Order[] {
    let orders = [...this.state.orders];
    if (filters?.userId) orders = orders.filter((o) => o.userId === filters.userId);
    if (filters?.supplierId) orders = orders.filter((o) => o.supplierId === filters.supplierId);
    if (filters?.deliveryPartnerId) orders = orders.filter((o) => o.deliveryPartnerId === filters.deliveryPartnerId);
    if (filters?.status) orders = orders.filter((o) => o.status === filters.status);
    return orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getOrderById(id: string): Order | undefined {
    return this.state.orders.find((o) => o.id === id || o.orderNumber === id);
  }

  public updateOrderAdmin(id: string, patch: Partial<Order>, env?: RuntimeEnv): Order | undefined {
    const idx = this.state.orders.findIndex((o) => o.id === id);
    if (idx < 0) return undefined;
    const prev = this.state.orders[idx];
    const now = new Date().toISOString();
    const updated: Order = {
      ...prev,
      ...patch,
      updatedAt: now,
    };
    if (patch.status && patch.status !== prev.status) {
      updated.timeline = [
        ...prev.timeline,
        {
          status: patch.status,
          timestamp: now,
          note: patch.deliveryNotes || "Updated directly by Marketplace Owner.",
        },
      ];
    }
    this.state.orders[idx] = updated;
    this.save(env);
    return updated;
  }

  public deleteOrder(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.orders.length;
    this.state.orders = this.state.orders.filter((o) => o.id !== id);
    this.save(env);
    return this.state.orders.length < initialLen;
  }

  public createPrepaidOrder(
    params: {
      userId: string;
      customerName: string;
      customerPhone: string;
      supplierId: string;
      deliveryAddress: CustomerAddress;
      items: Array<{ productId: string; quantity: number }>;
      paymentMethod: "upi" | "card" | "netbanking";
      razorpayPaymentId: string;
    },
    env?: RuntimeEnv
  ): { order?: Order; error?: string } {
    const supplier = this.getSupplierById(params.supplierId);
    if (!supplier) {
      return { error: "Supplier shop not found or unavailable." };
    }
    if (!supplier.isOpen) {
      return { error: `Store ${supplier.shopName} is currently closed.` };
    }

    let subtotal = 0;
    const orderItems: OrderItem[] = [];
    const productsToUpdate: Array<{ product: Product; newStock: number }> = [];
    const stopMap = new Map<string, OrderPickupStop>();

    for (const item of params.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return { error: "Quantity must be a whole number of at least 1." };
      }
      const product = this.getProductById(item.productId);
      if (!product || !product.isActive) {
        return { error: `Product ${item.productId} is not currently available.` };
      }
      if (product.availableStock < item.quantity) {
        return { error: `Insufficient stock for ${product.name}. Available: ${product.availableStock}` };
      }
      const itemSupplier = this.getSupplierById(product.supplierId) || supplier;
      if (!itemSupplier.isOpen) {
        return { error: `Store ${itemSupplier.shopName} is currently closed.` };
      }

      const itemTotal = product.price * item.quantity;
      subtotal += itemTotal;
      orderItems.push({
        id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: "",
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        totalPrice: itemTotal,
        imageUrl: product.imageUrls[0] || "",
        unit: product.unit,
        supplierId: itemSupplier.id,
        supplierName: itemSupplier.shopName,
      });

      const existingStop = stopMap.get(itemSupplier.id) || {
        id: `stop-${itemSupplier.id}`,
        supplierId: itemSupplier.id,
        supplierName: itemSupplier.shopName,
        supplierPhone: itemSupplier.phone,
        supplierAddress: itemSupplier.address,
        supplierLat: itemSupplier.lat,
        supplierLng: itemSupplier.lng,
        isPrimary: itemSupplier.id === supplier.id,
        items: [],
        subtotal: 0,
        status: "pending" as const,
      };
      existingStop.items.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        totalPrice: itemTotal,
        unit: product.unit,
      });
      existingStop.subtotal += itemTotal;
      stopMap.set(itemSupplier.id, existingStop);

      productsToUpdate.push({
        product,
        newStock: product.availableStock - item.quantity,
      });
    }

    for (const p of productsToUpdate) {
      p.product.availableStock = p.newStock;
    }

    const pickupStops = Array.from(stopMap.values()).sort((a, b) =>
      a.isPrimary === b.isPrimary ? 0 : a.isPrimary ? -1 : 1
    );
    const secondaryStops = pickupStops.filter((s) => !s.isPrimary);

    const distanceKm = calculateDistanceKm(
      params.deliveryAddress.lat,
      params.deliveryAddress.lng,
      supplier.lat,
      supplier.lng
    );
    const extraStopMins = secondaryStops.length * 3;
    const estimatedDeliveryMins = Math.min(
      30,
      Math.max(5, Math.round(supplier.preparationTimeMins + distanceKm * 2 + extraStopMins))
    );

    const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));
    const orderId = `ord-${Date.now()}`;
    const orderNumber = `FB-${Math.floor(100000 + Math.random() * 900000)}`;
    const deliveryFee = 20;
    const totalAmount = subtotal + deliveryFee;

    const nowIso = new Date().toISOString();
    const newOrder: Order = {
      id: orderId,
      orderNumber,
      userId: params.userId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      supplierId: supplier.id,
      supplierName: supplier.shopName,
      supplierPhone: supplier.phone,
      supplierAddress: supplier.address,
      supplierLat: supplier.lat,
      supplierLng: supplier.lng,
      deliveryAddress: params.deliveryAddress,
      items: orderItems.map((oi) => ({ ...oi, orderId })),
      pickupStops,
      status: "Awaiting Supplier Acceptance",
      subtotal,
      deliveryFee,
      discount: 0,
      totalAmount,
      paymentId: params.razorpayPaymentId,
      paymentMethod: params.paymentMethod,
      paymentStatus: "captured",
      deliveryOtp,
      distanceKm,
      estimatedDeliveryMins,
      timeline: [
        {
          status: "Payment Successful",
          timestamp: nowIso,
          note: `Prepaid via Razorpay (${params.paymentMethod.toUpperCase()}). ₹${totalAmount} captured.`,
        },
        {
          status: "Awaiting Supplier Acceptance",
          timestamp: nowIso,
          note:
            secondaryStops.length > 0
              ? `Routed to ${supplier.shopName} (primary) + ${secondaryStops
                  .map((s) => s.supplierName)
                  .join(", ")} for missing item pickup.`
              : `Sent to ${supplier.shopName} for immediate stock confirmation.`,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.state.orders.push(newOrder);
    this.save(env);
    return { order: newOrder };
  }

  public handleSupplierOrderAction(
    orderId: string,
    action: "accept" | "reject_before_accept" | "cancel_after_accept" | "prepare" | "pack",
    reason?: string,
    env?: RuntimeEnv
  ): { order?: Order; error?: string } {
    const order = this.getOrderById(orderId);
    if (!order) return { error: "Order not found." };

    const now = new Date().toISOString();

    if (action === "accept") {
      if (order.status !== "Awaiting Supplier Acceptance") {
        return { error: `Cannot accept order from state "${order.status}".` };
      }
      order.status = "Supplier Accepted";
      order.timeline.push({
        status: "Supplier Accepted",
        timestamp: now,
        note: "Store accepted order & confirmed physical stock in shelf.",
      });

      const onlineRider = this.state.riders.find(
        (r) =>
          r.isOnline &&
          r.isVerified &&
          getEffectiveRiderStatus(r) === "approved" &&
          !r.activeOrderId
      );
      if (onlineRider) {
        order.deliveryPartnerId = onlineRider.id;
        order.deliveryPartnerName = onlineRider.fullName;
        order.deliveryPartnerPhone = onlineRider.phone;
        order.deliveryPartnerVehicle = `${onlineRider.vehicleNumber} (${onlineRider.vehicleType === "ev_scooter" ? "EV Scooter" : "Bike"})`;
        onlineRider.activeOrderId = order.id;
        order.status = "Rider Assigned";
        order.timeline.push({
          status: "Rider Assigned",
          timestamp: now,
          note: `Rider ${onlineRider.fullName} assigned for pickup from store.`,
        });
      }
    } else if (action === "prepare") {
      order.status = "Preparing";
      order.timeline.push({
        status: "Preparing",
        timestamp: now,
        note: "Items are being picked and packed in eco-bag.",
      });
    } else if (action === "pack") {
      order.status = "Packed";
      order.timeline.push({
        status: "Packed",
        timestamp: now,
        note: "Package sealed & awaiting delivery rider handover.",
      });
    } else if (action === "reject_before_accept") {
      order.status = "Supplier Rejected";
      order.paymentStatus = "refunded";
      order.timeline.push({
        status: "Supplier Rejected",
        timestamp: now,
        note: `Store declined order before acceptance: "${reason || "Item temporarily out of stock"}". Full refund initiated.`,
      });
      order.timeline.push({
        status: "Refund Completed",
        timestamp: now,
        note: `Full refund of ₹${order.totalAmount} (including ₹20 delivery fee) processed via Razorpay. Zero supplier penalty.`,
      });
    } else if (action === "cancel_after_accept") {
      order.status = "Cancelled";
      order.paymentStatus = "refunded";
      order.timeline.push({
        status: "Cancelled",
        timestamp: now,
        note: `Store cancelled after initial acceptance: "${reason || "Stock discrepancy during packing"}".`,
      });
      order.timeline.push({
        status: "Refund Completed",
        timestamp: now,
        note: `Full refund of ₹${order.totalAmount} (including ₹20 delivery charge) returned to customer.`,
      });

      const penalty: SupplierPenalty = {
        id: `pen-${Date.now()}`,
        orderId: order.id,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
        amount: 20,
        reason: reason || "Cancelled order after stock-confirmed acceptance",
        status: "applied",
        createdAt: now,
      };
      this.state.supplierPenalties.push(penalty);

      if (order.deliveryPartnerId) {
        const r = this.getRiderById(order.deliveryPartnerId);
        if (r && r.activeOrderId === order.id) {
          r.activeOrderId = null;
        }
      }
    }

    order.updatedAt = now;
    this.save(env);
    return { order };
  }

  public handleRiderOrderAction(
    orderId: string,
    action: "pickup" | "pickup_stop" | "out_for_delivery" | "deliver",
    otpInput?: string,
    env?: RuntimeEnv,
    stopId?: string
  ): { order?: Order; error?: string } {
    const order = this.getOrderById(orderId);
    if (!order) return { error: "Order not found." };

    const now = new Date().toISOString();

    if (action === "pickup_stop") {
      if (!order.pickupStops || order.pickupStops.length === 0) {
        return { error: "No store pickup stops found on this order." };
      }
      const stop = order.pickupStops.find((s) => s.id === stopId || s.supplierId === stopId);
      if (!stop) return { error: "Pickup stop not found." };
      stop.status = "picked_up";
      stop.pickedUpAt = now;
      const doneCount = order.pickupStops.filter((s) => s.status === "picked_up").length;
      const allDone = doneCount === order.pickupStops.length;
      order.timeline.push({
        status: allDone ? "Picked Up" : order.status,
        timestamp: now,
        note: `Collected parcel from ${stop.supplierName} (${doneCount}/${order.pickupStops.length} stores collected).`,
      });
      if (allDone) {
        order.status = "Picked Up";
      }
    } else if (action === "pickup") {
      if (order.pickupStops && order.pickupStops.length > 0) {
        for (const s of order.pickupStops) {
          if (s.status !== "picked_up") {
            s.status = "picked_up";
            s.pickedUpAt = now;
          }
        }
      }
      order.status = "Picked Up";
      order.timeline.push({
        status: "Picked Up",
        timestamp: now,
        note:
          order.pickupStops && order.pickupStops.length > 1
            ? `All ${order.pickupStops.length} store parcels collected and verified by rider.`
            : "Rider verified parcel at store and collected from counter.",
      });
    } else if (action === "out_for_delivery") {
      const pendingStops = (order.pickupStops || []).filter((s) => s.status !== "picked_up");
      if (pendingStops.length > 0) {
        return {
          error: `Please collect parcels from ${pendingStops.map((s) => s.supplierName).join(", ")} before starting delivery.`,
        };
      }
      order.status = "Out for Delivery";
      order.timeline.push({
        status: "Out for Delivery",
        timestamp: now,
        note: "All parcels collected. Rider is navigating to customer delivery location.",
      });
    } else if (action === "deliver") {
      if (!otpInput || otpInput.trim() !== order.deliveryOtp) {
        return { error: "Invalid delivery PIN. Please ask customer for the correct 4-digit PIN." };
      }
      order.status = "Delivered";
      order.timeline.push({
        status: "Delivered",
        timestamp: now,
        note: "Delivery verified with 4-digit customer PIN. Order completed successfully.",
      });

      if (order.deliveryPartnerId) {
        const earning: RiderEarning = {
          id: `re-${Date.now()}`,
          orderId: order.id,
          deliveryPartnerId: order.deliveryPartnerId,
          amount: 10,
          status: "credited",
          orderNumber: order.orderNumber,
          createdAt: now,
        };
        this.state.riderEarnings.push(earning);

        const rider = this.getRiderById(order.deliveryPartnerId);
        if (rider) {
          rider.totalDeliveries += 1;
          rider.pendingBalance += 10;
          rider.activeOrderId = null;
        }
      }

      this.state.platformDeliveryRevenue += 10;
    }

    order.updatedAt = now;
    this.save(env);
    return { order };
  }

  // --- Financial Ledgers & Penalties ---
  public getSupplierPenalties(supplierId?: string): SupplierPenalty[] {
    if (supplierId) {
      return this.state.supplierPenalties.filter((p) => p.supplierId === supplierId);
    }
    return this.state.supplierPenalties;
  }

  public disputePenalty(
    penaltyId: string,
    disputeReason: string,
    env?: RuntimeEnv
  ): { penalty?: SupplierPenalty; error?: string } {
    const penalty = this.state.supplierPenalties.find((p) => p.id === penaltyId);
    if (!penalty) return { error: "Penalty record not found." };
    penalty.status = "disputed";
    penalty.disputeReason = disputeReason;
    this.save(env);
    return { penalty };
  }

  public reviewPenalty(
    penaltyId: string,
    decision: "waived" | "settled",
    env?: RuntimeEnv
  ): { penalty?: SupplierPenalty; error?: string } {
    const penalty = this.state.supplierPenalties.find((p) => p.id === penaltyId);
    if (!penalty) return { error: "Penalty not found." };
    penalty.status = decision;
    this.save(env);
    return { penalty };
  }

  public updatePenaltyAdmin(
    id: string,
    patch: Partial<SupplierPenalty>,
    env?: RuntimeEnv
  ): SupplierPenalty | undefined {
    const idx = this.state.supplierPenalties.findIndex((p) => p.id === id);
    if (idx < 0) return undefined;
    this.state.supplierPenalties[idx] = { ...this.state.supplierPenalties[idx], ...patch };
    this.save(env);
    return this.state.supplierPenalties[idx];
  }

  public deletePenalty(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.supplierPenalties.length;
    this.state.supplierPenalties = this.state.supplierPenalties.filter((p) => p.id !== id);
    this.save(env);
    return this.state.supplierPenalties.length < initialLen;
  }

  public getRiderEarnings(riderId: string): {
    earnings: RiderEarning[];
    totalDeliveries: number;
    pendingBalance: number;
  } {
    const earnings = this.state.riderEarnings.filter((e) => e.deliveryPartnerId === riderId);
    const rider = this.getRiderById(riderId);
    return {
      earnings,
      totalDeliveries: rider?.totalDeliveries || 0,
      pendingBalance: rider?.pendingBalance || 0,
    };
  }

  // --- Customer Complaints ---
  public getComplaints(userId?: string): CustomerComplaint[] {
    if (userId) return this.state.complaints.filter((c) => c.userId === userId);
    return this.state.complaints;
  }

  public createComplaint(
    data: Omit<CustomerComplaint, "id" | "createdAt" | "status">,
    env?: RuntimeEnv
  ): CustomerComplaint {
    const complaint: CustomerComplaint = {
      ...data,
      id: `comp-${Date.now()}`,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    this.state.complaints.push(complaint);
    this.save(env);
    return complaint;
  }

  public updateComplaintStatus(
    complaintId: string,
    status: CustomerComplaint["status"],
    notes?: string,
    env?: RuntimeEnv
  ): CustomerComplaint | undefined {
    const complaint = this.state.complaints.find((c) => c.id === complaintId);
    if (complaint) {
      complaint.status = status;
      if (notes !== undefined) complaint.resolutionNotes = notes;
      this.save(env);
      return complaint;
    }
    return undefined;
  }

  public updateComplaintAdmin(
    id: string,
    patch: Partial<CustomerComplaint>,
    env?: RuntimeEnv
  ): CustomerComplaint | undefined {
    const idx = this.state.complaints.findIndex((c) => c.id === id);
    if (idx < 0) return undefined;
    this.state.complaints[idx] = { ...this.state.complaints[idx], ...patch };
    this.save(env);
    return this.state.complaints[idx];
  }

  public deleteComplaint(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.complaints.length;
    this.state.complaints = this.state.complaints.filter((c) => c.id !== id);
    this.save(env);
    return this.state.complaints.length < initialLen;
  }

  // --- Service Areas ---
  public getServiceAreas(): ServiceArea[] {
    return this.state.serviceAreas;
  }

  public saveServiceArea(area: Partial<ServiceArea>, env?: RuntimeEnv): ServiceArea {
    if (area.id) {
      const idx = this.state.serviceAreas.findIndex((a) => a.id === area.id);
      if (idx >= 0) {
        this.state.serviceAreas[idx] = {
          ...this.state.serviceAreas[idx],
          ...area,
          centerLat: Number(area.centerLat ?? this.state.serviceAreas[idx].centerLat),
          centerLng: Number(area.centerLng ?? this.state.serviceAreas[idx].centerLng),
          radiusKm: Number(area.radiusKm ?? this.state.serviceAreas[idx].radiusKm),
          maxDeliveryMins: Number(area.maxDeliveryMins ?? this.state.serviceAreas[idx].maxDeliveryMins),
        };
        this.save(env);
        return this.state.serviceAreas[idx];
      }
    }
    const created: ServiceArea = {
      id: `area-${Date.now()}`,
      name: area.name?.trim() || "New Service Zone",
      city: area.city?.trim() || "Hyderabad",
      state: area.state?.trim() || "Telangana",
      pinCode: area.pinCode?.trim() || "500081",
      centerLat: Number(area.centerLat) || 17.4485,
      centerLng: Number(area.centerLng) || 78.3908,
      radiusKm: Number(area.radiusKm) || 5,
      isActive: area.isActive !== undefined ? Boolean(area.isActive) : true,
      maxDeliveryMins: Number(area.maxDeliveryMins) || 10,
    };
    this.state.serviceAreas.push(created);
    this.save(env);
    return created;
  }

  public deleteServiceArea(id: string, env?: RuntimeEnv): boolean {
    const initialLen = this.state.serviceAreas.length;
    this.state.serviceAreas = this.state.serviceAreas.filter((a) => a.id !== id);
    this.save(env);
    return this.state.serviceAreas.length < initialLen;
  }

  // --- Admin Metrics & Full Database Tables Snapshot ---
  public getAdminMetrics() {
    const totalOrders = this.state.orders.length;
    const completedOrders = this.state.orders.filter((o) => o.status === "Delivered").length;
    const cancelledOrders = this.state.orders.filter(
      (o) => o.status === "Cancelled" || o.status === "Supplier Rejected"
    ).length;
    const activeOrders = this.state.orders.filter(
      (o) =>
        ![
          "Delivered",
          "Cancelled",
          "Supplier Rejected",
          "Refund Completed",
          "Payment Pending",
        ].includes(o.status)
    ).length;

    const totalGmv = this.state.orders
      .filter((o) => o.status === "Delivered")
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const riderPayouts = this.state.riderEarnings.reduce((acc, r) => acc + r.amount, 0);
    const penaltiesCollected = this.state.supplierPenalties
      .filter((p) => p.status === "settled" || p.status === "applied")
      .reduce((acc, p) => acc + p.amount, 0);

    const totalRefunds = this.state.orders
      .filter((o) => o.paymentStatus === "refunded")
      .reduce((acc, o) => acc + o.totalAmount, 0);

    return {
      totalCustomers: this.state.users.filter((u) => u.role === "customer").length,
      totalSuppliers: this.state.suppliers.length,
      totalRiders: this.state.riders.length,
      totalOrders,
      activeOrders,
      completedOrders,
      cancelledOrders,
      totalGmv,
      platformDeliveryRevenue: this.state.platformDeliveryRevenue,
      riderEarningsTotal: riderPayouts,
      penaltiesCollected,
      totalRefunds,
    };
  }

  public getFullTablesSnapshot() {
    return {
      metrics: this.getAdminMetrics(),
      storefront: this.state.storefront,
      categories: this.getCategories(),
      products: this.state.products,
      suppliers: this.state.suppliers,
      riders: this.state.riders,
      orders: this.getOrders(),
      users: this.state.users,
      penalties: this.state.supplierPenalties,
      complaints: this.state.complaints,
      serviceAreas: this.state.serviceAreas,
      riderEarnings: this.state.riderEarnings,
    };
  }
}

export const marketplaceDb = new MarketplaceDatabase();
