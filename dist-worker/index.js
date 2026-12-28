var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/server/sqlDatabase.ts
var STATE_ROW_ID = "primary";
function isSqlDatabase(value) {
  return Boolean(
    value && typeof value === "object" && typeof value.prepare === "function"
  );
}
__name(isSqlDatabase, "isSqlDatabase");
var localDatabase = null;
function resolveDatabase(env) {
  const binding = env ? env.DB : void 0;
  if (isSqlDatabase(binding)) return binding;
  return localDatabase;
}
__name(resolveDatabase, "resolveDatabase");
function isDatabaseConfigured(env) {
  return Boolean(resolveDatabase(env));
}
__name(isDatabaseConfigured, "isDatabaseConfigured");
async function loadStateRow(db) {
  try {
    const row = await db.prepare("SELECT payload FROM app_state WHERE id = ?").bind(STATE_ROW_ID).first();
    return { ok: true, payload: typeof row?.payload === "string" ? row.payload : null };
  } catch (error) {
    console.warn("Database state read failed; retaining in-memory state:", error);
    return { ok: false, payload: null };
  }
}
__name(loadStateRow, "loadStateRow");
async function saveStateRow(db, stateJson) {
  try {
    await db.prepare(
      "INSERT INTO app_state (id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at"
    ).bind(STATE_ROW_ID, stateJson, (/* @__PURE__ */ new Date()).toISOString()).run();
    return true;
  } catch (error) {
    console.warn("Database state write failed:", error);
    return false;
  }
}
__name(saveStateRow, "saveStateRow");

// src/data/marketplaceCatalog.ts
var image = /* @__PURE__ */ __name((name) => `/src/assets/images/${name}`, "image");
var MANDATORY_CATEGORIES = [
  { id: "cat-1", name: "Fresh Fruits & Vegetables", slug: "fresh-fruits-vegetables", iconName: "Leaf", imageUrl: image("category_fresh_fruits_veg_1798106518734.jpg"), isActive: true, displayOrder: 1, subcategories: ["Fresh Fruits", "Vegetables", "Herbs"] },
  { id: "cat-2", name: "Dairy, Eggs & Bakery", slug: "dairy-eggs-bakery", iconName: "Milk", imageUrl: image("category_dairy_bakery_1798106521084.jpg"), isActive: true, displayOrder: 2, subcategories: ["Milk", "Eggs", "Bakery"] },
  { id: "cat-3", name: "Meat & Seafood", slug: "meat-seafood", iconName: "Fish", imageUrl: image("category_meat_seafood_1798112283363.jpg"), isActive: true, displayOrder: 3, subcategories: ["Chicken", "Mutton", "Seafood"] },
  { id: "cat-4", name: "Gourmet & Snacks", slug: "gourmet-snacks", iconName: "Cookie", imageUrl: image("category_gourmet_snacks_1798106521545.jpg"), isActive: true, displayOrder: 4, subcategories: ["Snacks", "Chocolates", "Gourmet Foods"] },
  { id: "cat-5", name: "Staples & Cooking Essentials", slug: "staples-cooking-essentials", iconName: "Wheat", imageUrl: image("product_grocery_spices_oil_1798112596921.jpg"), isActive: true, displayOrder: 5, subcategories: ["Rice & Grains", "Pulses", "Spices & Oils"] },
  { id: "cat-6", name: "Beverages", slug: "beverages", iconName: "Coffee", imageUrl: image("category_gourmet_snacks_1798106521545.jpg"), isActive: true, displayOrder: 6, subcategories: ["Tea & Coffee", "Juices", "Water"] },
  { id: "cat-7", name: "Home Care", slug: "home-care", iconName: "House", imageUrl: image("category_home_care_1798106520870.jpg"), isActive: true, displayOrder: 7, subcategories: ["Cleaning", "Laundry", "Paper Products"] },
  { id: "cat-8", name: "Beauty & Cosmetics", slug: "beauty-cosmetics", iconName: "Sparkles", imageUrl: image("category_beauty_cosmetics_1798112284701.jpg"), isActive: true, displayOrder: 8, subcategories: ["Skin Care", "Hair Care", "Cosmetics"] },
  { id: "cat-9", name: "Personal Care", slug: "personal-care", iconName: "Heart", imageUrl: image("category_beauty_cosmetics_1798112284701.jpg"), isActive: true, displayOrder: 9, subcategories: ["Bath & Body", "Oral Care", "Grooming"] },
  { id: "cat-10", name: "Baby Care", slug: "baby-care", iconName: "Baby", imageUrl: image("category_baby_stationery_1798112285517.jpg"), isActive: true, displayOrder: 10, subcategories: ["Diapers", "Baby Food", "Baby Hygiene"] },
  { id: "cat-11", name: "Health & Wellness", slug: "health-wellness", iconName: "ShieldPlus", imageUrl: image("category_beauty_cosmetics_1798112284701.jpg"), isActive: true, displayOrder: 11, subcategories: ["Vitamins", "Wellness", "First Aid"] },
  { id: "cat-12", name: "Home & Kitchen", slug: "home-kitchen", iconName: "CookingPot", imageUrl: image("product_kitchen_cookware_1798112597041.jpg"), isActive: true, displayOrder: 12, subcategories: ["Cookware", "Kitchen Tools", "Storage"] },
  { id: "cat-13", name: "Electronics & Gadgets", slug: "electronics-gadgets", iconName: "Smartphone", imageUrl: image("category_electronics_gadgets_1798112285417.jpg"), isActive: true, displayOrder: 13, subcategories: ["Accessories", "Gadgets", "Batteries"] },
  { id: "cat-14", name: "Fashion & Footwear", slug: "fashion-footwear", iconName: "Shirt", imageUrl: image("category_fashion_footwear_1798112286604.jpg"), isActive: true, displayOrder: 14, subcategories: ["Clothing", "Footwear", "Accessories"] },
  { id: "cat-15", name: "Books & Stationery", slug: "books-stationery", iconName: "BookOpen", imageUrl: image("category_baby_stationery_1798112285517.jpg"), isActive: true, displayOrder: 15, subcategories: ["Notebooks", "Writing", "Books"] },
  { id: "cat-16", name: "Toys & Games", slug: "toys-games", iconName: "Puzzle", imageUrl: image("category_baby_stationery_1798112285517.jpg"), isActive: true, displayOrder: 16, subcategories: ["Toys", "Board Games", "Outdoor Play"] },
  { id: "cat-17", name: "Pet Care", slug: "pet-care", iconName: "PawPrint", imageUrl: image("category_home_care_1798106520870.jpg"), isActive: true, displayOrder: 17, subcategories: ["Pet Food", "Treats", "Pet Hygiene"] },
  { id: "cat-18", name: "Frozen Foods", slug: "frozen-foods", iconName: "Snowflake", imageUrl: image("category_dairy_bakery_1798106521084.jpg"), isActive: true, displayOrder: 18, subcategories: ["Frozen Snacks", "Ice Cream", "Ready to Cook"] },
  { id: "cat-19", name: "Puja & Festive Needs", slug: "puja-festive-needs", iconName: "Flame", imageUrl: image("product_grocery_spices_oil_1798112596921.jpg"), isActive: true, displayOrder: 19, subcategories: ["Puja Essentials", "Festive Decor", "Incense"] },
  { id: "cat-20", name: "Automotive & Utility", slug: "automotive-utility", iconName: "Wrench", imageUrl: image("category_electronics_gadgets_1798112285417.jpg"), isActive: true, displayOrder: 20, subcategories: ["Vehicle Care", "Tools", "Everyday Utility"] }
];
var INITIAL_SERVICE_AREAS = [
  {
    id: "area-hyderabad-500081",
    name: "HITEC City & Madhapur",
    city: "Hyderabad",
    state: "Telangana",
    pinCode: "500081",
    centerLat: 17.4475,
    centerLng: 78.3912,
    radiusKm: 5,
    isActive: true,
    maxDeliveryMins: 30
  }
];
var INITIAL_SUPPLIERS = [
  {
    id: "supp-101",
    userId: "usr-supp-1",
    shopName: "FarmDirect Hyderabad",
    ownerName: "Rameshwar Reddy",
    phone: "+91 98480 12345",
    email: "farmdirect.hyd@gmail.com",
    address: "Madhapur Main Road",
    city: "Hyderabad",
    state: "Telangana",
    pinCode: "500081",
    lat: 17.448,
    lng: 78.3895,
    deliveryRadiusKm: 5,
    isOpen: true,
    isVerified: true,
    rating: 4.8,
    totalRatings: 124,
    fssaiNumber: "PENDING",
    gstinNumber: "",
    tradeLicenseNumber: "PENDING",
    preparationTimeMins: 5,
    bannerUrl: image("category_fresh_fruits_veg_1798106518734.jpg"),
    categories: ["cat-1", "cat-2", "cat-5"],
    createdAt: "2025-01-01T00:00:00.000Z"
  },
  {
    id: "supp-102",
    userId: "usr-supp-2",
    shopName: "DailyCrest Bakery",
    ownerName: "Ananya Deshmukh",
    phone: "+91 98201 67890",
    email: "dailycrest.bakery@gmail.com",
    address: "HITEC City",
    city: "Hyderabad",
    state: "Telangana",
    pinCode: "500081",
    lat: 17.4435,
    lng: 78.382,
    deliveryRadiusKm: 5,
    isOpen: true,
    isVerified: true,
    rating: 4.7,
    totalRatings: 86,
    fssaiNumber: "PENDING",
    gstinNumber: "",
    tradeLicenseNumber: "PENDING",
    preparationTimeMins: 8,
    bannerUrl: image("category_dairy_bakery_1798106521084.jpg"),
    categories: ["cat-2", "cat-4", "cat-5"],
    createdAt: "2025-01-01T00:00:00.000Z"
  }
];
function product(id, categoryId, name, brand, description, imageUrl, price, unit, supplierId = "supp-101") {
  return {
    id,
    categoryId,
    name,
    brand,
    description,
    imageUrls: [image(imageUrl)],
    mrp: Math.round(price * 1.2),
    price,
    unit,
    netQuantity: unit,
    countryOfOrigin: "India",
    isActive: true,
    isApproved: true,
    supplierId,
    availableStock: 24,
    createdAt: "2025-01-01T00:00:00.000Z"
  };
}
__name(product, "product");
var INITIAL_PRODUCTS = [
  product("prod-fruit-basket", "cat-1", "Seasonal Fruit Basket", "FarmDirect", "A fresh assortment of seasonal fruits.", "category_fresh_fruits_veg_1798106518734.jpg", 249, "1 basket"),
  product("prod-tomatoes", "cat-1", "Farm Fresh Tomatoes", "FarmDirect", "Juicy tomatoes selected from local farms.", "category_fresh_fruits_veg_1798106518734.jpg", 39, "500 g"),
  product("prod-milk", "cat-2", "Farm Fresh Milk", "DailyCrest", "Fresh toned milk for everyday use.", "category_dairy_bakery_1798106521084.jpg", 34, "500 ml"),
  product("prod-croissants", "cat-2", "Butter Croissants", "DailyCrest", "Flaky, freshly baked butter croissants.", "product_bakery_croissants_cake_1798112597471.jpg", 129, "2 pieces", "supp-102"),
  product("prod-spice-mix", "cat-5", "Everyday Spice Box", "FarmDirect", "A fragrant blend of essential Indian spices.", "product_grocery_spices_oil_1798112596921.jpg", 149, "200 g"),
  product("prod-banana-chips", "cat-4", "Crispy Banana Chips", "DailyCrest", "Lightly salted crunchy banana chips.", "category_gourmet_snacks_1798106521545.jpg", 69, "150 g", "supp-102"),
  product("prod-cookware", "cat-12", "Everyday Cookware Set", "Neighbourhood Essentials", "Practical cookware for daily home cooking.", "product_kitchen_cookware_1798112597041.jpg", 699, "1 set"),
  product("prod-home-cleaner", "cat-7", "Multi-Surface Cleaner", "Neighbourhood Essentials", "A fresh-scented cleaner for hard surfaces.", "category_home_care_1798106520870.jpg", 119, "500 ml"),
  product("prod-skin-care", "cat-8", "Daily Care Essentials", "Neighbourhood Essentials", "Gentle daily-use personal care essentials.", "category_beauty_cosmetics_1798112284701.jpg", 199, "1 pack"),
  product("prod-gadget", "cat-13", "Everyday Phone Accessory", "Neighbourhood Essentials", "A handy accessory for compatible devices.", "category_electronics_gadgets_1798112285417.jpg", 249, "1 piece")
];
var CROSS_STORE_COMPARISON_PRODUCTS = [
  product("prod-fruit-basket-102", "cat-1", "Seasonal Fruit Basket", "DailyCrest", "A fresh assortment of seasonal fruits.", "category_fresh_fruits_veg_1798106518734.jpg", 259, "1 basket", "supp-102"),
  product("prod-milk-102", "cat-2", "Farm Fresh Milk", "FarmDirect", "Fresh toned milk for everyday use.", "category_dairy_bakery_1798106521084.jpg", 36, "500 ml", "supp-102"),
  product("prod-spice-mix-102", "cat-5", "Everyday Spice Box", "DailyCrest", "A fragrant blend of essential Indian spices.", "product_grocery_spices_oil_1798112596921.jpg", 145, "200 g", "supp-102")
];
var heroSlides = [
  {
    id: "slide-fresh-local",
    label: "Fresh Finds",
    eyebrow: "Your neighbourhood, thoughtfully stocked",
    title: "Freshness, closer to home",
    subtitle: "Discover everyday essentials from trusted local stores.",
    imageUrl: image("hero_marketplace_showcase_1798112285958.jpg"),
    ctaLabel: "Shop fresh",
    categoryId: "cat-1",
    isActive: true,
    displayOrder: 1
  },
  {
    id: "slide-quick-delivery",
    label: "Quick Commerce",
    eyebrow: "Local stores, at your door",
    title: "Good things are just around the corner",
    subtitle: "Browse local favourites and get them delivered.",
    imageUrl: image("hero_quickcommerce_fresh_1798106519841.jpg"),
    ctaLabel: "Explore collections",
    categoryId: null,
    isActive: true,
    displayOrder: 2
  }
];
var INITIAL_STOREFRONT_CONFIG = {
  brandName: "Omnibazaar",
  allEssentialsImageUrl: image("hero_marketplace_showcase_1798112285958.jpg"),
  deliveryPromiseText: "Local essentials, delivered with care",
  footerBrandText: "Omnibazaar Technologies India Pvt. Ltd.",
  heroSlides
};
var CURATED_IMAGE_GALLERY = [
  { label: "Fresh fruits and vegetables", url: image("category_fresh_fruits_veg_1798106518734.jpg") },
  { label: "Dairy and bakery", url: image("category_dairy_bakery_1798106521084.jpg") },
  { label: "Meat and seafood", url: image("category_meat_seafood_1798112283363.jpg") },
  { label: "Gourmet snacks", url: image("category_gourmet_snacks_1798106521545.jpg") },
  { label: "Home care", url: image("category_home_care_1798106520870.jpg") },
  { label: "Beauty and cosmetics", url: image("category_beauty_cosmetics_1798112284701.jpg") },
  { label: "Baby care and stationery", url: image("category_baby_stationery_1798112285517.jpg") },
  { label: "Electronics and gadgets", url: image("category_electronics_gadgets_1798112285417.jpg") },
  { label: "Fashion and footwear", url: image("category_fashion_footwear_1798112286604.jpg") },
  { label: "Fresh marketplace showcase", url: image("hero_marketplace_showcase_1798112285958.jpg") },
  { label: "Quick commerce", url: image("hero_quickcommerce_fresh_1798106519841.jpg") },
  { label: "Bakery treats", url: image("product_bakery_croissants_cake_1798112597471.jpg") },
  { label: "Grocery essentials", url: image("product_grocery_spices_oil_1798112596921.jpg") },
  { label: "Kitchen cookware", url: image("product_kitchen_cookware_1798112597041.jpg") }
];

// src/lib/riderVerification.ts
function getEffectiveRiderStatus(rider) {
  if (rider.verificationStatus === "pending" || rider.verificationStatus === "approved" || rider.verificationStatus === "rejected") {
    return rider.verificationStatus;
  }
  return rider.isVerified ? "approved" : "pending";
}
__name(getEffectiveRiderStatus, "getEffectiveRiderStatus");
function maskAadhaarNumber(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length < 4) {
    return "";
  }
  const last4 = digits.slice(-4);
  return `XXXX-XXXX-${last4}`;
}
__name(maskAadhaarNumber, "maskAadhaarNumber");
function isValidIndianVehicleNumber(raw) {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, " ");
  const compact = cleaned.replace(/[\s-]/g, "");
  return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(compact) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(compact);
}
__name(isValidIndianVehicleNumber, "isValidIndianVehicleNumber");
function isValidIndianDrivingLicense(raw) {
  const compact = raw.trim().toUpperCase().replace(/[\s-/]/g, "");
  return /^[A-Z]{2}\d{2}[A-Z0-9]{4,16}$/.test(compact) && /\d{4,}/.test(compact);
}
__name(isValidIndianDrivingLicense, "isValidIndianDrivingLicense");
function validateRiderDocuments(input) {
  const fullName = String(input.fullName || "").trim();
  const phoneRaw = String(input.phone || "").trim();
  const phoneDigits2 = phoneRaw.replace(/\D/g, "");
  const vehicleType = input.vehicleType || "ev_scooter";
  const isBicycle = vehicleType === "bicycle";
  const rawVehicle = String(input.vehicleNumber || "").trim().toUpperCase();
  const rawDl = String(input.drivingLicense || "").trim().toUpperCase();
  const maskedAadhaar = maskAadhaarNumber(input.aadhaarNumber);
  const normalizedVehicle = isBicycle ? !rawVehicle || rawVehicle === "NA" || rawVehicle === "N/A" || rawVehicle === "NONE" ? "BICYCLE" : rawVehicle : rawVehicle.replace(/\s+/g, " ");
  const normalizedDl = isBicycle ? !rawDl || rawDl === "NA" || rawDl === "N/A" || rawDl === "NONE" || rawDl === "EXEMPT" ? "EXEMPT" : rawDl : rawDl.replace(/\s+/g, " ");
  const checks = [];
  const issues = [];
  const nameValid = fullName.length >= 2 && /[a-zA-Z]/.test(fullName);
  checks.push({
    key: "fullName",
    label: "Full Name",
    value: fullName || "Missing",
    valid: nameValid,
    detail: nameValid ? "Looks valid. Cross-check against DL and Aadhaar." : "Enter the rider's full legal name (at least 2 letters)."
  });
  if (!nameValid) issues.push("Full name must contain at least 2 letters.");
  const phoneValid = phoneDigits2.length >= 10 && phoneDigits2.length <= 15;
  checks.push({
    key: "phone",
    label: "Mobile Number",
    value: phoneRaw || "Missing",
    valid: phoneValid,
    detail: phoneValid ? "Valid 10-digit+ mobile format. Confirm reachability by call/OTP." : "Enter a valid 10-digit mobile number."
  });
  if (!phoneValid) issues.push("A valid 10-digit mobile number is required.");
  const vehicleValid = isBicycle ? true : isValidIndianVehicleNumber(normalizedVehicle);
  checks.push({
    key: "vehicleNumber",
    label: isBicycle ? "Vehicle Registration (Bicycle)" : "Vehicle RC Number",
    value: normalizedVehicle || "Missing",
    valid: vehicleValid,
    detail: isBicycle ? "Bicycle / electric cycle is exempt from RTO registration." : vehicleValid ? "Matches Indian RC format. Cross-check owner/status on parivahan.gov.in." : "Expected Indian RC format (e.g. TS 09 EQ 9988 or MH 12 AB 1234)."
  });
  if (!vehicleValid) {
    issues.push("Vehicle registration number must match Indian RC format (e.g. TS 09 EQ 9988).");
  }
  const dlValid = isBicycle ? true : isValidIndianDrivingLicense(normalizedDl);
  checks.push({
    key: "drivingLicense",
    label: isBicycle ? "Driving License (Bicycle)" : "Driving License (DL)",
    value: normalizedDl || "Missing",
    valid: dlValid,
    detail: isBicycle ? "Bicycle riders are exempt from motor vehicle DL." : dlValid ? "Matches Indian DL format. Verify validity and expiry on parivahan.gov.in." : "Expected Indian DL format (e.g. TS-0920230012345 or MH12 20200012345)."
  });
  if (!dlValid) {
    issues.push("Driving license must match Indian DL format (e.g. TS-0920230012345).");
  }
  const aadhaarLast4 = maskedAadhaar ? maskedAadhaar.slice(-4) : "";
  const aadhaarValid = Boolean(aadhaarLast4) && /^\d{4}$/.test(aadhaarLast4) && aadhaarLast4 !== "0000";
  checks.push({
    key: "aadhaar",
    label: "Aadhaar (Masked Last 4)",
    value: maskedAadhaar || "Missing",
    valid: aadhaarValid,
    detail: aadhaarValid ? "Stored safely as masked last 4 digits only. Confirm match via DigiLocker or masked card." : "Provide the last 4 digits of Aadhaar (e.g. XXXX-XXXX-4412)."
  });
  if (!aadhaarValid) {
    issues.push("Provide valid last 4 digits of Aadhaar (e.g. XXXX-XXXX-4412).");
  }
  return {
    valid: issues.length === 0,
    issues,
    checks,
    normalizedVehicle,
    normalizedDl,
    maskedAadhaar: aadhaarValid ? maskedAadhaar : ""
  };
}
__name(validateRiderDocuments, "validateRiderDocuments");

// src/server/marketplaceDb.ts
function sanitizeSafeImageUrl(raw, fallback = "") {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/src/assets/") || trimmed.startsWith("/assets/")) {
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
__name(sanitizeSafeImageUrl, "sanitizeSafeImageUrl");
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}
__name(calculateDistanceKm, "calculateDistanceKm");
function cloneDefaultStorefront() {
  return {
    ...INITIAL_STOREFRONT_CONFIG,
    heroSlides: INITIAL_STOREFRONT_CONFIG.heroSlides.map((s) => ({ ...s }))
  };
}
__name(cloneDefaultStorefront, "cloneDefaultStorefront");
var MarketplaceDatabase = class {
  constructor() {
    this.hydrated = false;
    this.hydrationPromise = null;
    this.pendingSavePromise = null;
    this.fileAdapter = null;
    this.state = this.buildDefaultSeedState();
  }
  static {
    __name(this, "MarketplaceDatabase");
  }
  setFileAdapter(adapter) {
    this.fileAdapter = adapter;
    try {
      const raw = adapter.read();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          this.state = this.normalizeLoadedState(parsed);
        }
      }
    } catch (e) {
      console.warn("Could not read local database snapshot, keeping defaults:", e);
    }
  }
  buildDefaultSeedState() {
    const defaultUsers = [
      {
        id: "usr-cust-1",
        role: "customer",
        phone: "+91 98765 43210",
        fullName: "Aarav Sharma",
        email: "aarav.sharma@example.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active"
      },
      {
        id: "usr-supp-1",
        role: "supplier",
        phone: "+91 98480 12345",
        fullName: "Rameshwar Reddy",
        email: "farmdirect.hyd@gmail.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active"
      },
      {
        id: "usr-supp-2",
        role: "supplier",
        phone: "+91 98201 67890",
        fullName: "Ananya Deshmukh",
        email: "dailycrest.bakery@gmail.com",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active"
      },
      {
        id: "usr-rider-1",
        role: "delivery",
        phone: "+91 99887 76655",
        fullName: "Suresh Kumar",
        email: "suresh.rider@omnibazaar.in",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active"
      },
      {
        id: "usr-admin-1",
        role: "admin",
        phone: "+91 90000 00001",
        fullName: "Marketplace Operations Admin",
        email: "hq@omnibazaar.in",
        createdAt: "2025-01-01T00:00:00.000Z",
        status: "active"
      }
    ];
    const defaultAddresses = [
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
        isDefault: true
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
        lng: 78.382,
        isDefault: false
      }
    ];
    const defaultRiders = [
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
        currentLat: 17.448,
        currentLng: 78.3895,
        totalDeliveries: 48,
        pendingBalance: 480,
        createdAt: "2025-01-10T08:00:00.000Z"
      }
    ];
    return {
      users: defaultUsers,
      addresses: defaultAddresses,
      suppliers: INITIAL_SUPPLIERS.map((s) => ({ ...s })),
      riders: defaultRiders,
      categories: MANDATORY_CATEGORIES.map((c) => ({ ...c, subcategories: [...c.subcategories] })),
      products: [...INITIAL_PRODUCTS, ...CROSS_STORE_COMPARISON_PRODUCTS].map((p) => ({
        ...p,
        imageUrls: [...p.imageUrls]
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
      multiStoreComparisonSeeded: true
    };
  }
  normalizeLoadedState(parsed) {
    const defaults = this.buildDefaultSeedState();
    const state = {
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
      platformDeliveryRevenue: typeof parsed.platformDeliveryRevenue === "number" ? parsed.platformDeliveryRevenue : 0,
      storefront: parsed.storefront && Array.isArray(parsed.storefront.heroSlides) ? parsed.storefront : defaults.storefront,
      customerFavoritesByUser: parsed.customerFavoritesByUser && typeof parsed.customerFavoritesByUser === "object" ? parsed.customerFavoritesByUser : {},
      catalogBootstrapped: Boolean(parsed.catalogBootstrapped),
      multiStoreComparisonSeeded: Boolean(parsed.multiStoreComparisonSeeded)
    };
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
    return state;
  }
  async ensureHydrated(env) {
    if (!resolveDatabase(env)) {
      this.hydrated = true;
      return;
    }
    const isServerless = Boolean(env?.DB) || Boolean(env?.CF_PAGES) || typeof process !== "undefined" && Boolean(process.env?.VERCEL);
    if (this.hydrated && !isServerless) return;
    if (this.hydrationPromise) {
      return this.hydrationPromise;
    }
    this.hydrationPromise = this.hydrateFromDatabase(env).finally(() => {
      this.hydrationPromise = null;
    });
    return this.hydrationPromise;
  }
  async hydrateFromDatabase(env) {
    const db = resolveDatabase(env);
    if (!db) {
      this.hydrated = true;
      return;
    }
    const result = await loadStateRow(db);
    if (!result.ok) {
      return;
    }
    if (result.payload) {
      try {
        const parsed = JSON.parse(result.payload);
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
          this.state = this.normalizeLoadedState(parsed);
          this.hydrated = true;
          return;
        }
      } catch (e) {
        console.warn("Stored state row could not be parsed; reseeding defaults:", e);
      }
    }
    await saveStateRow(db, JSON.stringify(this.state));
    this.hydrated = true;
  }
  async flushPendingSave() {
    if (this.pendingSavePromise) {
      await this.pendingSavePromise;
    }
  }
  save(env) {
    const db = resolveDatabase(env);
    if (db) {
      const syncPromise = saveStateRow(db, JSON.stringify(this.state)).then(() => void 0);
      this.pendingSavePromise = syncPromise.finally(() => {
        if (this.pendingSavePromise === syncPromise) {
          this.pendingSavePromise = null;
        }
      });
      return;
    }
    if (this.fileAdapter) {
      try {
        this.fileAdapter.write(JSON.stringify(this.state, null, 2));
      } catch (e) {
        console.error("Failed to write local database file:", e);
      }
    }
  }
  // --- Storefront Templates & Images ---
  getStorefront() {
    return this.state.storefront;
  }
  updateStorefront(patch, env) {
    const curr = this.state.storefront;
    this.state.storefront = {
      ...curr,
      brandName: typeof patch.brandName === "string" && patch.brandName.trim() ? patch.brandName.trim() : curr.brandName,
      allEssentialsImageUrl: patch.allEssentialsImageUrl ? sanitizeSafeImageUrl(patch.allEssentialsImageUrl, curr.allEssentialsImageUrl) : curr.allEssentialsImageUrl,
      deliveryPromiseText: typeof patch.deliveryPromiseText === "string" && patch.deliveryPromiseText.trim() ? patch.deliveryPromiseText.trim() : curr.deliveryPromiseText,
      footerBrandText: typeof patch.footerBrandText === "string" && patch.footerBrandText.trim() ? patch.footerBrandText.trim() : curr.footerBrandText,
      heroSlides: Array.isArray(patch.heroSlides) ? patch.heroSlides.map((s, idx) => ({
        ...s,
        imageUrl: sanitizeSafeImageUrl(s.imageUrl, INITIAL_STOREFRONT_CONFIG.allEssentialsImageUrl),
        displayOrder: Number(s.displayOrder) || idx + 1
      })) : curr.heroSlides
    };
    this.save(env);
    return this.state.storefront;
  }
  saveHeroSlide(slide, env) {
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
          displayOrder: slide.displayOrder !== void 0 ? Number(slide.displayOrder) : slides[idx].displayOrder
        };
        slides.sort((a, b) => a.displayOrder - b.displayOrder);
        this.save(env);
        return slides[idx];
      }
    }
    const newSlide = {
      id: `slide-${Date.now()}`,
      label: slide.label?.trim() || "Featured Showcase",
      eyebrow: slide.eyebrow?.trim() || "Neighbourhood Concierge",
      title: slide.title?.trim() || "Curated Seasonal Collection",
      subtitle: slide.subtitle?.trim() || "Delivered fresh from verified neighborhood partners.",
      imageUrl: cleanImage,
      ctaLabel: slide.ctaLabel?.trim() || "Explore Collection",
      categoryId: slide.categoryId && slide.categoryId !== "" ? slide.categoryId : null,
      isActive: slide.isActive !== void 0 ? Boolean(slide.isActive) : true,
      displayOrder: slide.displayOrder !== void 0 ? Number(slide.displayOrder) : slides.length + 1
    };
    slides.push(newSlide);
    slides.sort((a, b) => a.displayOrder - b.displayOrder);
    this.save(env);
    return newSlide;
  }
  deleteHeroSlide(id, env) {
    const initialLen = this.state.storefront.heroSlides.length;
    this.state.storefront.heroSlides = this.state.storefront.heroSlides.filter((s) => s.id !== id);
    this.save(env);
    return this.state.storefront.heroSlides.length < initialLen;
  }
  resetStorefront(env) {
    this.state.storefront = cloneDefaultStorefront();
    this.save(env);
    return this.state.storefront;
  }
  // --- Users ---
  getUsers() {
    return this.state.users;
  }
  getUserById(id) {
    return this.state.users.find((u) => u.id === id);
  }
  getUserByRole(role) {
    return this.state.users.find((u) => u.role === role);
  }
  upsertAuthenticatedUser(params, env) {
    const cleanPhone = (params.phone || "").trim();
    const cleanPhoneDigits = cleanPhone.replace(/\D/g, "").slice(-10);
    const cleanEmail = (params.email || "").trim().toLowerCase();
    const existing = this.state.users.find((u) => {
      const uEmail = (u.email || "").trim().toLowerCase();
      const uDigits = (u.phone || "").replace(/\D/g, "").slice(-10);
      return cleanEmail && uEmail === cleanEmail || cleanPhoneDigits.length === 10 && uDigits === cleanPhoneDigits;
    });
    if (existing) {
      if (params.fullName && params.fullName.trim() && !params.fullName.startsWith("Omnibazaar ")) {
        existing.fullName = params.fullName.trim();
      }
      if (cleanEmail && !existing.email) existing.email = cleanEmail;
      if (cleanPhone && (!existing.phone || existing.phone.length < 10)) existing.phone = cleanPhone;
      if (params.avatarUrl) existing.avatarUrl = sanitizeSafeImageUrl(params.avatarUrl, "");
      if (params.role && params.role !== "customer" && existing.role === "customer") {
        existing.role = params.role;
      }
      this.save(env);
      return existing;
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      role: params.role || "customer",
      phone: cleanPhone || `+91 ${Math.floor(7e9 + Math.random() * 2999999999)}`,
      fullName: params.fullName || "Omnibazaar Shopper",
      email: cleanEmail || void 0,
      avatarUrl: params.avatarUrl ? sanitizeSafeImageUrl(params.avatarUrl, "") : void 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      status: "active"
    };
    this.state.users.push(newUser);
    this.save(env);
    return newUser;
  }
  saveUserAdmin(user, env) {
    if (user.id) {
      const idx = this.state.users.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        this.state.users[idx] = {
          ...this.state.users[idx],
          ...user,
          avatarUrl: user.avatarUrl !== void 0 ? sanitizeSafeImageUrl(user.avatarUrl, "") : this.state.users[idx].avatarUrl
        };
        this.save(env);
        return this.state.users[idx];
      }
    }
    const created = {
      id: `usr-${Date.now()}`,
      role: user.role && ["customer", "supplier", "delivery", "admin"].includes(user.role) ? user.role : "customer",
      phone: user.phone || "+91 90000 00000",
      fullName: user.fullName || "Marketplace Member",
      email: user.email?.trim().toLowerCase() || void 0,
      avatarUrl: user.avatarUrl ? sanitizeSafeImageUrl(user.avatarUrl, "") : void 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      status: user.status === "suspended" ? "suspended" : "active"
    };
    this.state.users.push(created);
    this.save(env);
    return created;
  }
  deleteUser(id, env) {
    const initialLen = this.state.users.length;
    this.state.users = this.state.users.filter((u) => u.id !== id);
    this.save(env);
    return this.state.users.length < initialLen;
  }
  // --- Addresses ---
  getAddresses(userId) {
    return this.state.addresses.filter((a) => a.userId === userId);
  }
  addAddress(address, env) {
    const newAddr = {
      ...address,
      id: `addr-${Date.now()}`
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
  getFavorites(userId) {
    const key = userId || "usr-cust-1";
    const map = this.state.customerFavoritesByUser || {};
    const entry = map[key];
    return {
      userId: key,
      productIds: Array.isArray(entry?.productIds) ? [...entry.productIds] : [],
      supplierIds: Array.isArray(entry?.supplierIds) ? [...entry.supplierIds] : []
    };
  }
  toggleFavorite(userId, kind, targetId, env) {
    const key = userId || "usr-cust-1";
    if (!this.state.customerFavoritesByUser) {
      this.state.customerFavoritesByUser = {};
    }
    const curr = this.state.customerFavoritesByUser[key] || { productIds: [], supplierIds: [] };
    if (kind === "product") {
      curr.productIds = curr.productIds.includes(targetId) ? curr.productIds.filter((id) => id !== targetId) : [...curr.productIds, targetId];
    } else {
      curr.supplierIds = curr.supplierIds.includes(targetId) ? curr.supplierIds.filter((id) => id !== targetId) : [...curr.supplierIds, targetId];
    }
    this.state.customerFavoritesByUser[key] = curr;
    this.save(env);
    return this.getFavorites(key);
  }
  // --- Categories ---
  getCategories() {
    return [...this.state.categories].sort((a, b) => a.displayOrder - b.displayOrder);
  }
  saveCategory(category, env) {
    const cleanImage = sanitizeSafeImageUrl(
      category.imageUrl,
      "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"
    );
    const cleanSlug = (category.slug || category.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `cat-${Date.now()}`;
    if (category.id) {
      const idx = this.state.categories.findIndex((c) => c.id === category.id);
      if (idx >= 0) {
        this.state.categories[idx] = {
          ...this.state.categories[idx],
          ...category,
          slug: cleanSlug,
          imageUrl: cleanImage,
          displayOrder: category.displayOrder !== void 0 ? Number(category.displayOrder) : this.state.categories[idx].displayOrder,
          subcategories: Array.isArray(category.subcategories) ? category.subcategories : this.state.categories[idx].subcategories
        };
        this.save(env);
        return this.state.categories[idx];
      }
    }
    const created = {
      id: category.id || `cat-${Date.now()}`,
      name: category.name.trim(),
      slug: cleanSlug,
      iconName: category.iconName || "ShoppingBag",
      imageUrl: cleanImage,
      isActive: category.isActive !== void 0 ? Boolean(category.isActive) : true,
      displayOrder: category.displayOrder !== void 0 ? Number(category.displayOrder) : this.state.categories.length + 1,
      subcategories: Array.isArray(category.subcategories) && category.subcategories.length > 0 ? category.subcategories : ["Daily Essentials"]
    };
    this.state.categories.push(created);
    this.save(env);
    return created;
  }
  deleteCategory(id, env) {
    const initialLen = this.state.categories.length;
    this.state.categories = this.state.categories.filter((c) => c.id !== id);
    this.save(env);
    return this.state.categories.length < initialLen;
  }
  // --- Products ---
  getProducts(filters) {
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
        (p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      );
    }
    return result;
  }
  getProductById(id) {
    return this.state.products.find((p) => p.id === id);
  }
  saveProduct(product2, env) {
    const cleanImages = Array.isArray(product2.imageUrls) && product2.imageUrls.length > 0 ? product2.imageUrls.map((u) => sanitizeSafeImageUrl(u, "")).filter(Boolean) : void 0;
    if (product2.id) {
      const idx = this.state.products.findIndex((p) => p.id === product2.id);
      if (idx >= 0) {
        this.state.products[idx] = {
          ...this.state.products[idx],
          ...product2,
          price: Number(product2.price),
          mrp: product2.mrp !== void 0 ? Number(product2.mrp) : this.state.products[idx].mrp,
          availableStock: product2.availableStock !== void 0 ? Number(product2.availableStock) : this.state.products[idx].availableStock,
          imageUrls: cleanImages && cleanImages.length > 0 ? cleanImages : this.state.products[idx].imageUrls
        };
        this.save(env);
        return this.state.products[idx];
      }
    }
    const newProd = {
      id: `prod-${Date.now()}`,
      categoryId: product2.categoryId || this.state.categories[0]?.id || "cat-1",
      subcategoryId: product2.subcategoryId || "",
      name: product2.name.trim(),
      brand: product2.brand?.trim() || "Local Shop Brand",
      description: product2.description?.trim() || "Fresh neighborhood product",
      imageUrls: cleanImages && cleanImages.length > 0 ? cleanImages : ["/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg"],
      mrp: Number(product2.mrp || product2.price),
      price: Number(product2.price),
      unit: product2.unit || "1 unit",
      netQuantity: product2.netQuantity || product2.unit || "1 unit",
      fssaiLicense: product2.fssaiLicense || "",
      countryOfOrigin: product2.countryOfOrigin || "India",
      isActive: product2.isActive !== void 0 ? Boolean(product2.isActive) : true,
      isApproved: product2.isApproved !== void 0 ? Boolean(product2.isApproved) : true,
      supplierId: product2.supplierId || this.state.suppliers[0]?.id || "supp-101",
      availableStock: product2.availableStock !== void 0 ? Number(product2.availableStock) : 20,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.products.push(newProd);
    this.save(env);
    return newProd;
  }
  deleteProduct(id, env) {
    const initialLen = this.state.products.length;
    this.state.products = this.state.products.filter((p) => p.id !== id);
    this.save(env);
    return this.state.products.length < initialLen;
  }
  // --- Suppliers & Location Matching ---
  getSuppliers() {
    return this.state.suppliers;
  }
  getSupplierById(id) {
    return this.state.suppliers.find((s) => s.id === id);
  }
  getSupplierByUserId(userId) {
    return this.state.suppliers.find((s) => s.userId === userId);
  }
  getSuppliersByUserId(userId) {
    return this.state.suppliers.filter((s) => s.userId === userId);
  }
  updateSupplier(supplier, env) {
    const idx = this.state.suppliers.findIndex((s) => s.id === supplier.id);
    if (idx >= 0) {
      this.state.suppliers[idx] = {
        ...this.state.suppliers[idx],
        ...supplier,
        bannerUrl: supplier.bannerUrl !== void 0 ? sanitizeSafeImageUrl(supplier.bannerUrl, this.state.suppliers[idx].bannerUrl || "") : this.state.suppliers[idx].bannerUrl
      };
      this.save(env);
      return this.state.suppliers[idx];
    }
    return void 0;
  }
  saveSupplierAdmin(supplier, env) {
    if (supplier.id) {
      const updated = this.updateSupplier(supplier, env);
      if (updated) return updated;
    }
    const created = {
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
      isOpen: supplier.isOpen !== void 0 ? Boolean(supplier.isOpen) : true,
      isVerified: supplier.isVerified !== void 0 ? Boolean(supplier.isVerified) : true,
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
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.suppliers.push(created);
    this.save(env);
    return created;
  }
  deleteSupplier(id, env, removeProducts = false) {
    const initialLen = this.state.suppliers.length;
    this.state.suppliers = this.state.suppliers.filter((s) => s.id !== id);
    if (removeProducts && this.state.suppliers.length < initialLen) {
      this.state.products = this.state.products.filter((p) => p.supplierId !== id);
    }
    this.save(env);
    return this.state.suppliers.length < initialLen;
  }
  getNearbySuppliers(lat, lng) {
    return this.state.suppliers.map((supp) => {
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
        estimatedDeliveryMins
      };
    }).sort((a, b) => a.distanceKm - b.distanceKm);
  }
  // --- Delivery Partners (Riders) ---
  getRiders() {
    return this.state.riders;
  }
  getRiderById(id) {
    return this.state.riders.find((r) => r.id === id);
  }
  getRiderByUserId(userId) {
    return this.state.riders.find((r) => r.userId === userId);
  }
  updateRider(rider, env) {
    const idx = this.state.riders.findIndex((r) => r.id === rider.id);
    if (idx >= 0) {
      this.state.riders[idx] = { ...this.state.riders[idx], ...rider };
      this.save(env);
      return this.state.riders[idx];
    }
    return void 0;
  }
  saveRiderAdmin(rider, env) {
    const maskedAadhaar = rider.aadhaarNumber !== void 0 ? maskAadhaarNumber(rider.aadhaarNumber) : void 0;
    if (rider.id) {
      const existing = this.getRiderById(rider.id);
      if (existing) {
        const nextStatus = rider.verificationStatus || (rider.isVerified !== void 0 ? rider.isVerified ? "approved" : "pending" : getEffectiveRiderStatus(existing));
        const nextIsVerified = nextStatus === "approved";
        const updated = this.updateRider(
          {
            ...rider,
            id: existing.id,
            ...maskedAadhaar !== void 0 ? { aadhaarNumber: maskedAadhaar || existing.aadhaarNumber } : {},
            verificationStatus: nextStatus,
            isVerified: nextIsVerified,
            isOnline: nextIsVerified ? rider.isOnline !== void 0 ? Boolean(rider.isOnline) : existing.isOnline : false
          },
          env
        );
        if (updated) return updated;
      }
    }
    const status = rider.verificationStatus || (rider.isVerified === false ? "pending" : "approved");
    const isVerified = status === "approved";
    const created = {
      id: `rider-${Date.now()}`,
      userId: rider.userId || "usr-rider-1",
      fullName: rider.fullName?.trim() || "Delivery Rider",
      phone: rider.phone || "+91 99000 00000",
      vehicleType: rider.vehicleType || "ev_scooter",
      vehicleNumber: rider.vehicleNumber || "TS 09 EV 0001",
      drivingLicense: rider.drivingLicense || "PENDING",
      aadhaarNumber: maskedAadhaar || "XXXX-XXXX-0000",
      isOnline: isVerified && rider.isOnline !== void 0 ? Boolean(rider.isOnline) : false,
      isVerified,
      verificationStatus: status,
      verificationNotes: rider.verificationNotes || "",
      verifiedAt: isVerified ? (/* @__PURE__ */ new Date()).toISOString() : void 0,
      activeOrderId: rider.activeOrderId ?? null,
      currentLat: Number(rider.currentLat) || 17.448,
      currentLng: Number(rider.currentLng) || 78.3895,
      totalDeliveries: Number(rider.totalDeliveries) || 0,
      pendingBalance: Number(rider.pendingBalance) || 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.riders.push(created);
    this.save(env);
    return created;
  }
  verifyRiderAdmin(id, decision, notes, verifiedBy, env) {
    const existing = this.getRiderById(id);
    if (!existing) return void 0;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const cleanedNotes = String(notes || "").trim();
    const patch = {
      id: existing.id,
      verificationStatus: decision,
      isVerified: decision === "approved",
      verificationNotes: cleanedNotes,
      verifiedBy,
      verifiedAt: decision === "pending" ? void 0 : now,
      ...decision !== "approved" ? { isOnline: false } : {}
    };
    return this.updateRider(patch, env);
  }
  resubmitRiderDetails(id, updates, env) {
    const existing = this.getRiderById(id);
    if (!existing) return void 0;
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
        verifiedAt: void 0,
        verifiedBy: void 0,
        govVerification: void 0,
        resubmittedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      env
    );
  }
  applyGovVerificationResult(id, summary, env) {
    const existing = this.getRiderById(id);
    if (!existing) return void 0;
    const now = summary.checkedAt || (/* @__PURE__ */ new Date()).toISOString();
    if (summary.overallStatus === "approved") {
      return this.updateRider(
        {
          id: existing.id,
          verificationStatus: "approved",
          isVerified: true,
          verificationNotes: summary.summary,
          verifiedBy: `gov-kyc:${summary.provider}`,
          verifiedAt: now,
          govVerification: summary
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
          govVerification: summary
        },
        env
      );
    }
    return this.updateRider(
      {
        id: existing.id,
        govVerification: summary,
        ...existing.verificationStatus === "pending" || !existing.isVerified ? { isOnline: false, isVerified: false } : {}
      },
      env
    );
  }
  deleteRider(id, env) {
    const initialLen = this.state.riders.length;
    this.state.riders = this.state.riders.filter((r) => r.id !== id);
    this.save(env);
    return this.state.riders.length < initialLen;
  }
  registerSupplier(params, env) {
    const existingUser = params.userId ? this.getUserById(params.userId) : void 0;
    const user = existingUser || this.upsertAuthenticatedUser(
      {
        fullName: params.ownerName,
        phone: params.phone,
        email: params.email,
        role: "supplier"
      },
      env
    );
    const newSupplier = {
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
      deliveryRadiusKm: params.deliveryRadiusKm || 5,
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
      categories: Array.isArray(params.categories) && params.categories.length > 0 ? params.categories : ["Grocery", "Fruits", "Vegetables", "Household & Kitchen"],
      onboardingPaid: params.onboardingPaid !== void 0 ? Boolean(params.onboardingPaid) : true,
      onboardingPaymentId: params.onboardingPaymentId,
      onboardingFeePaid: params.onboardingFeePaid !== void 0 ? Number(params.onboardingFeePaid) : 499,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.suppliers.push(newSupplier);
    this.save(env);
    return newSupplier;
  }
  registerRider(params, env) {
    const user = (params.userId ? this.getUserById(params.userId) : void 0) || this.upsertAuthenticatedUser(
      { fullName: params.fullName, phone: params.phone, email: params.email, role: "delivery" },
      env
    );
    const newRider = {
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
      currentLat: 17.448,
      currentLng: 78.3895,
      totalDeliveries: 0,
      pendingBalance: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.riders.push(newRider);
    this.save(env);
    return newRider;
  }
  // --- Orders & Prepaid Lifecycle ---
  getOrders(filters) {
    let orders = [...this.state.orders];
    if (filters?.userId) orders = orders.filter((o) => o.userId === filters.userId);
    if (filters?.supplierId) orders = orders.filter((o) => o.supplierId === filters.supplierId);
    if (filters?.deliveryPartnerId) orders = orders.filter((o) => o.deliveryPartnerId === filters.deliveryPartnerId);
    if (filters?.status) orders = orders.filter((o) => o.status === filters.status);
    return orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  getOrderById(id) {
    return this.state.orders.find((o) => o.id === id || o.orderNumber === id);
  }
  updateOrderAdmin(id, patch, env) {
    const idx = this.state.orders.findIndex((o) => o.id === id);
    if (idx < 0) return void 0;
    const prev = this.state.orders[idx];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const updated = {
      ...prev,
      ...patch,
      updatedAt: now
    };
    if (patch.status && patch.status !== prev.status) {
      updated.timeline = [
        ...prev.timeline,
        {
          status: patch.status,
          timestamp: now,
          note: patch.deliveryNotes || "Updated directly by Marketplace Owner."
        }
      ];
    }
    this.state.orders[idx] = updated;
    this.save(env);
    return updated;
  }
  deleteOrder(id, env) {
    const initialLen = this.state.orders.length;
    this.state.orders = this.state.orders.filter((o) => o.id !== id);
    this.save(env);
    return this.state.orders.length < initialLen;
  }
  createPrepaidOrder(params, env) {
    const supplier = this.getSupplierById(params.supplierId);
    if (!supplier) {
      return { error: "Supplier shop not found or unavailable." };
    }
    if (!supplier.isOpen) {
      return { error: `Store ${supplier.shopName} is currently closed.` };
    }
    let subtotal = 0;
    const orderItems = [];
    const productsToUpdate = [];
    const stopMap = /* @__PURE__ */ new Map();
    for (const item of params.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return { error: "Quantity must be a whole number of at least 1." };
      }
      const product2 = this.getProductById(item.productId);
      if (!product2 || !product2.isActive) {
        return { error: `Product ${item.productId} is not currently available.` };
      }
      if (product2.availableStock < item.quantity) {
        return { error: `Insufficient stock for ${product2.name}. Available: ${product2.availableStock}` };
      }
      const itemSupplier = this.getSupplierById(product2.supplierId) || supplier;
      if (!itemSupplier.isOpen) {
        return { error: `Store ${itemSupplier.shopName} is currently closed.` };
      }
      const itemTotal = product2.price * item.quantity;
      subtotal += itemTotal;
      orderItems.push({
        id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: "",
        productId: product2.id,
        productName: product2.name,
        quantity: item.quantity,
        unitPrice: product2.price,
        totalPrice: itemTotal,
        imageUrl: product2.imageUrls[0] || "",
        unit: product2.unit,
        supplierId: itemSupplier.id,
        supplierName: itemSupplier.shopName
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
        status: "pending"
      };
      existingStop.items.push({
        productId: product2.id,
        productName: product2.name,
        quantity: item.quantity,
        unitPrice: product2.price,
        totalPrice: itemTotal,
        unit: product2.unit
      });
      existingStop.subtotal += itemTotal;
      stopMap.set(itemSupplier.id, existingStop);
      productsToUpdate.push({
        product: product2,
        newStock: product2.availableStock - item.quantity
      });
    }
    for (const p of productsToUpdate) {
      p.product.availableStock = p.newStock;
    }
    const pickupStops = Array.from(stopMap.values()).sort(
      (a, b) => a.isPrimary === b.isPrimary ? 0 : a.isPrimary ? -1 : 1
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
    const deliveryOtp = String(Math.floor(1e3 + Math.random() * 9e3));
    const orderId = `ord-${Date.now()}`;
    const orderNumber = `FB-${Math.floor(1e5 + Math.random() * 9e5)}`;
    const deliveryFee = 20;
    const totalAmount = subtotal + deliveryFee;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const newOrder = {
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
          note: `Prepaid via Razorpay (${params.paymentMethod.toUpperCase()}). \u20B9${totalAmount} captured.`
        },
        {
          status: "Awaiting Supplier Acceptance",
          timestamp: nowIso,
          note: secondaryStops.length > 0 ? `Routed to ${supplier.shopName} (primary) + ${secondaryStops.map((s) => s.supplierName).join(", ")} for missing item pickup.` : `Sent to ${supplier.shopName} for immediate stock confirmation.`
        }
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    };
    this.state.orders.push(newOrder);
    this.save(env);
    return { order: newOrder };
  }
  handleSupplierOrderAction(orderId, action, reason, env) {
    const order = this.getOrderById(orderId);
    if (!order) return { error: "Order not found." };
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (action === "accept") {
      if (order.status !== "Awaiting Supplier Acceptance") {
        return { error: `Cannot accept order from state "${order.status}".` };
      }
      order.status = "Supplier Accepted";
      order.timeline.push({
        status: "Supplier Accepted",
        timestamp: now,
        note: "Store accepted order & confirmed physical stock in shelf."
      });
      const onlineRider = this.state.riders.find(
        (r) => r.isOnline && r.isVerified && getEffectiveRiderStatus(r) === "approved" && !r.activeOrderId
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
          note: `Rider ${onlineRider.fullName} assigned for pickup from store.`
        });
      }
    } else if (action === "prepare") {
      order.status = "Preparing";
      order.timeline.push({
        status: "Preparing",
        timestamp: now,
        note: "Items are being picked and packed in eco-bag."
      });
    } else if (action === "pack") {
      order.status = "Packed";
      order.timeline.push({
        status: "Packed",
        timestamp: now,
        note: "Package sealed & awaiting delivery rider handover."
      });
    } else if (action === "reject_before_accept") {
      order.status = "Supplier Rejected";
      order.paymentStatus = "refunded";
      order.timeline.push({
        status: "Supplier Rejected",
        timestamp: now,
        note: `Store declined order before acceptance: "${reason || "Item temporarily out of stock"}". Full refund initiated.`
      });
      order.timeline.push({
        status: "Refund Completed",
        timestamp: now,
        note: `Full refund of \u20B9${order.totalAmount} (including \u20B920 delivery fee) processed via Razorpay. Zero supplier penalty.`
      });
    } else if (action === "cancel_after_accept") {
      order.status = "Cancelled";
      order.paymentStatus = "refunded";
      order.timeline.push({
        status: "Cancelled",
        timestamp: now,
        note: `Store cancelled after initial acceptance: "${reason || "Stock discrepancy during packing"}".`
      });
      order.timeline.push({
        status: "Refund Completed",
        timestamp: now,
        note: `Full refund of \u20B9${order.totalAmount} (including \u20B920 delivery charge) returned to customer.`
      });
      const penalty = {
        id: `pen-${Date.now()}`,
        orderId: order.id,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
        amount: 20,
        reason: reason || "Cancelled order after stock-confirmed acceptance",
        status: "applied",
        createdAt: now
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
  handleRiderOrderAction(orderId, action, otpInput, env, stopId) {
    const order = this.getOrderById(orderId);
    if (!order) return { error: "Order not found." };
    const now = (/* @__PURE__ */ new Date()).toISOString();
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
        note: `Collected parcel from ${stop.supplierName} (${doneCount}/${order.pickupStops.length} stores collected).`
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
        note: order.pickupStops && order.pickupStops.length > 1 ? `All ${order.pickupStops.length} store parcels collected and verified by rider.` : "Rider verified parcel at store and collected from counter."
      });
    } else if (action === "out_for_delivery") {
      const pendingStops = (order.pickupStops || []).filter((s) => s.status !== "picked_up");
      if (pendingStops.length > 0) {
        return {
          error: `Please collect parcels from ${pendingStops.map((s) => s.supplierName).join(", ")} before starting delivery.`
        };
      }
      order.status = "Out for Delivery";
      order.timeline.push({
        status: "Out for Delivery",
        timestamp: now,
        note: "All parcels collected. Rider is navigating to customer delivery location."
      });
    } else if (action === "deliver") {
      if (!otpInput || otpInput.trim() !== order.deliveryOtp) {
        return { error: "Invalid delivery PIN. Please ask customer for the correct 4-digit PIN." };
      }
      order.status = "Delivered";
      order.timeline.push({
        status: "Delivered",
        timestamp: now,
        note: "Delivery verified with 4-digit customer PIN. Order completed successfully."
      });
      if (order.deliveryPartnerId) {
        const earning = {
          id: `re-${Date.now()}`,
          orderId: order.id,
          deliveryPartnerId: order.deliveryPartnerId,
          amount: 10,
          status: "credited",
          orderNumber: order.orderNumber,
          createdAt: now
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
  getSupplierPenalties(supplierId) {
    if (supplierId) {
      return this.state.supplierPenalties.filter((p) => p.supplierId === supplierId);
    }
    return this.state.supplierPenalties;
  }
  disputePenalty(penaltyId, disputeReason, env) {
    const penalty = this.state.supplierPenalties.find((p) => p.id === penaltyId);
    if (!penalty) return { error: "Penalty record not found." };
    penalty.status = "disputed";
    penalty.disputeReason = disputeReason;
    this.save(env);
    return { penalty };
  }
  reviewPenalty(penaltyId, decision, env) {
    const penalty = this.state.supplierPenalties.find((p) => p.id === penaltyId);
    if (!penalty) return { error: "Penalty not found." };
    penalty.status = decision;
    this.save(env);
    return { penalty };
  }
  updatePenaltyAdmin(id, patch, env) {
    const idx = this.state.supplierPenalties.findIndex((p) => p.id === id);
    if (idx < 0) return void 0;
    this.state.supplierPenalties[idx] = { ...this.state.supplierPenalties[idx], ...patch };
    this.save(env);
    return this.state.supplierPenalties[idx];
  }
  deletePenalty(id, env) {
    const initialLen = this.state.supplierPenalties.length;
    this.state.supplierPenalties = this.state.supplierPenalties.filter((p) => p.id !== id);
    this.save(env);
    return this.state.supplierPenalties.length < initialLen;
  }
  getRiderEarnings(riderId) {
    const earnings = this.state.riderEarnings.filter((e) => e.deliveryPartnerId === riderId);
    const rider = this.getRiderById(riderId);
    return {
      earnings,
      totalDeliveries: rider?.totalDeliveries || 0,
      pendingBalance: rider?.pendingBalance || 0
    };
  }
  // --- Customer Complaints ---
  getComplaints(userId) {
    if (userId) return this.state.complaints.filter((c) => c.userId === userId);
    return this.state.complaints;
  }
  createComplaint(data, env) {
    const complaint = {
      ...data,
      id: `comp-${Date.now()}`,
      status: "open",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.state.complaints.push(complaint);
    this.save(env);
    return complaint;
  }
  updateComplaintStatus(complaintId, status, notes, env) {
    const complaint = this.state.complaints.find((c) => c.id === complaintId);
    if (complaint) {
      complaint.status = status;
      if (notes !== void 0) complaint.resolutionNotes = notes;
      this.save(env);
      return complaint;
    }
    return void 0;
  }
  updateComplaintAdmin(id, patch, env) {
    const idx = this.state.complaints.findIndex((c) => c.id === id);
    if (idx < 0) return void 0;
    this.state.complaints[idx] = { ...this.state.complaints[idx], ...patch };
    this.save(env);
    return this.state.complaints[idx];
  }
  deleteComplaint(id, env) {
    const initialLen = this.state.complaints.length;
    this.state.complaints = this.state.complaints.filter((c) => c.id !== id);
    this.save(env);
    return this.state.complaints.length < initialLen;
  }
  // --- Service Areas ---
  getServiceAreas() {
    return this.state.serviceAreas;
  }
  saveServiceArea(area, env) {
    if (area.id) {
      const idx = this.state.serviceAreas.findIndex((a) => a.id === area.id);
      if (idx >= 0) {
        this.state.serviceAreas[idx] = {
          ...this.state.serviceAreas[idx],
          ...area,
          centerLat: Number(area.centerLat ?? this.state.serviceAreas[idx].centerLat),
          centerLng: Number(area.centerLng ?? this.state.serviceAreas[idx].centerLng),
          radiusKm: Number(area.radiusKm ?? this.state.serviceAreas[idx].radiusKm),
          maxDeliveryMins: Number(area.maxDeliveryMins ?? this.state.serviceAreas[idx].maxDeliveryMins)
        };
        this.save(env);
        return this.state.serviceAreas[idx];
      }
    }
    const created = {
      id: `area-${Date.now()}`,
      name: area.name?.trim() || "New Service Zone",
      city: area.city?.trim() || "Hyderabad",
      state: area.state?.trim() || "Telangana",
      pinCode: area.pinCode?.trim() || "500081",
      centerLat: Number(area.centerLat) || 17.4485,
      centerLng: Number(area.centerLng) || 78.3908,
      radiusKm: Number(area.radiusKm) || 5,
      isActive: area.isActive !== void 0 ? Boolean(area.isActive) : true,
      maxDeliveryMins: Number(area.maxDeliveryMins) || 10
    };
    this.state.serviceAreas.push(created);
    this.save(env);
    return created;
  }
  deleteServiceArea(id, env) {
    const initialLen = this.state.serviceAreas.length;
    this.state.serviceAreas = this.state.serviceAreas.filter((a) => a.id !== id);
    this.save(env);
    return this.state.serviceAreas.length < initialLen;
  }
  // --- Admin Metrics & Full Database Tables Snapshot ---
  getAdminMetrics() {
    const totalOrders = this.state.orders.length;
    const completedOrders = this.state.orders.filter((o) => o.status === "Delivered").length;
    const cancelledOrders = this.state.orders.filter(
      (o) => o.status === "Cancelled" || o.status === "Supplier Rejected"
    ).length;
    const activeOrders = this.state.orders.filter(
      (o) => ![
        "Delivered",
        "Cancelled",
        "Supplier Rejected",
        "Refund Completed",
        "Payment Pending"
      ].includes(o.status)
    ).length;
    const totalGmv = this.state.orders.filter((o) => o.status === "Delivered").reduce((acc, o) => acc + o.totalAmount, 0);
    const riderPayouts = this.state.riderEarnings.reduce((acc, r) => acc + r.amount, 0);
    const penaltiesCollected = this.state.supplierPenalties.filter((p) => p.status === "settled" || p.status === "applied").reduce((acc, p) => acc + p.amount, 0);
    const totalRefunds = this.state.orders.filter((o) => o.paymentStatus === "refunded").reduce((acc, o) => acc + o.totalAmount, 0);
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
      totalRefunds
    };
  }
  getFullTablesSnapshot() {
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
      riderEarnings: this.state.riderEarnings
    };
  }
};
var marketplaceDb = new MarketplaceDatabase();

// src/server/accessControl.ts
var deny = /* @__PURE__ */ __name((status, error) => ({ status, body: { success: false, error } }), "deny");
function ownsShop(uid, shopId) {
  if (!uid || typeof shopId !== "string") return false;
  const shop = marketplaceDb.getSupplierById(shopId);
  if (!shop) return false;
  if (shop.userId === uid) return true;
  const user = marketplaceDb.getUserById(uid);
  const email = String(user?.email || "").trim().toLowerCase();
  const phone = String(user?.phone || "").replace(/\D/g, "").slice(-10);
  return Boolean(
    email && String(shop.email || "").trim().toLowerCase() === email || phone.length === 10 && shop.phone.replace(/\D/g, "").slice(-10) === phone
  );
}
__name(ownsShop, "ownsShop");
var ownsRider = /* @__PURE__ */ __name((uid, id) => typeof id === "string" && marketplaceDb.getRiderById(id)?.userId === uid, "ownsRider");
function canSeeOrder(c, o) {
  if (c.isOwner) return true;
  if (!c.uid || !o) return false;
  return o.userId === c.uid || ownsRider(c.uid, o.deliveryPartnerId) || ownsShop(c.uid, o.supplierId) || Boolean(o.pickupStops?.some((s) => ownsShop(c.uid, s.supplierId)));
}
__name(canSeeOrder, "canSeeOrder");
function authorize(c, method, path, query, body) {
  if (path === "/api/auth/switch-role") return deny(403, "Role switching is disabled.");
  const isPrivate = /^\/api\/(orders|customer|complaints|supplier\/|rider\/)/.test(path) || path === "/api/riders/register" || path === "/api/suppliers/register";
  if (!isPrivate) return null;
  if (c.isOwner) return null;
  const uid = c.uid;
  if (!uid && method === "GET") {
    if (/^\/api\/(orders|complaints|customer\/addresses|supplier\/penalties)$/.test(path)) return { status: 200, body: [] };
    if (path === "/api/customer/favorites") return { status: 200, body: marketplaceDb.getFavorites("signed-out") };
  }
  if (!uid) return deny(401, "Please sign in to continue.");
  if (query.has("userId")) query.set("userId", uid);
  if (body && typeof body === "object") body.userId = uid;
  if (path.startsWith("/api/customer/") || path === "/api/complaints" && method === "GET") query.set("userId", uid);
  const forbidden = deny(403, "You do not have access to this record.");
  const id = /* @__PURE__ */ __name((re) => path.match(re)?.[1], "id");
  let m;
  if (m = id(/^\/api\/supplier\/shops\/([^/]+)$/)) return ownsShop(uid, m) ? null : forbidden;
  if (path === "/api/supplier/shops" && method === "POST" && body?.parentSupplierId && !ownsShop(uid, body.parentSupplierId)) return forbidden;
  if (path === "/api/supplier/store-status") return ownsShop(uid, body?.supplierId) ? null : forbidden;
  if (m = id(/^\/api\/supplier\/products\/([^/]+)/)) return ownsShop(uid, marketplaceDb.getProductById(m)?.supplierId) ? null : forbidden;
  if (path === "/api/supplier/products") {
    const existing = body?.id ? marketplaceDb.getProductById(body.id) : void 0;
    return ownsShop(uid, body?.supplierId) && (!existing || ownsShop(uid, existing.supplierId)) ? null : forbidden;
  }
  if (m = id(/^\/api\/supplier\/orders\/([^/]+)\/action$/)) {
    const order = marketplaceDb.getOrderById(m);
    return ownsShop(uid, order?.supplierId) ? null : forbidden;
  }
  if (m = id(/^\/api\/supplier\/penalties\/([^/]+)\/dispute$/)) {
    const penalty = marketplaceDb.getSupplierPenalties().find((p) => p.id === m);
    return ownsShop(uid, penalty?.supplierId) ? null : forbidden;
  }
  if (path === "/api/rider/active-job" || path === "/api/rider/earnings") return ownsRider(uid, query.get("riderId")) ? null : forbidden;
  if (path === "/api/rider/toggle-status") return ownsRider(uid, body?.riderId) ? null : forbidden;
  if (m = id(/^\/api\/rider\/orders\/([^/]+)\/action$/)) {
    const order = marketplaceDb.getOrderById(m);
    return ownsRider(uid, order?.deliveryPartnerId) ? null : forbidden;
  }
  return null;
}
__name(authorize, "authorize");
function hideOtp(c, o) {
  if (!o || o.userId === c.uid || c.isOwner) return o;
  const { deliveryOtp: _otp, ...rest } = o;
  return rest;
}
__name(hideOtp, "hideOtp");
var publicShop = /* @__PURE__ */ __name((c, s) => {
  if (c.isOwner || ownsShop(c.uid, s?.id)) return s;
  const { email: _e, onboardingPaymentId: _p, ...rest } = s;
  return rest;
}, "publicShop");
function redact(c, path, body) {
  if (!body) return body;
  if (path === "/api/orders" && Array.isArray(body)) return body.filter((o) => canSeeOrder(c, o)).map((o) => hideOtp(c, o));
  if (/^\/api\/orders\/(?!checkout)/.test(path) && body.id) return canSeeOrder(c, body) ? hideOtp(c, body) : { error: "Order not found." };
  if (path === "/api/supplier/penalties" && Array.isArray(body)) return body.filter((p) => c.isOwner || ownsShop(c.uid, p.supplierId));
  if (body.activeOrder) return { ...body, activeOrder: hideOtp(c, body.activeOrder) };
  if (body.order && path !== "/api/orders/checkout") return { ...body, order: hideOtp(c, body.order) };
  if (path === "/api/suppliers" || path === "/api/suppliers/nearby") {
    return Array.isArray(body) ? body.map((s) => s.supplier ? { ...s, supplier: publicShop(c, s.supplier) } : publicShop(c, s)) : body;
  }
  if (/^\/api\/suppliers\/[^/]+$/.test(path) && body.id) return publicShop(c, body);
  if (path === "/api/supplier/shops" && body.shops) return { ...body, shops: body.shops.map((s) => publicShop(c, s)) };
  return body;
}
__name(redact, "redact");

// src/server/runtimeEnv.ts
function stripWrappingQuotes(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
__name(stripWrappingQuotes, "stripWrappingQuotes");
function readEnv(key, env) {
  if (env && typeof env[key] === "string") {
    return stripWrappingQuotes(env[key]);
  }
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return stripWrappingQuotes(process.env[key]);
  }
  return "";
}
__name(readEnv, "readEnv");
function getConfiguredOwnerEmail(env) {
  const raw = readEnv("OWNER_ADMIN_EMAIL", env).toLowerCase();
  if (!raw || raw === "[your_owner_email]" || !raw.includes("@")) {
    return null;
  }
  return raw;
}
__name(getConfiguredOwnerEmail, "getConfiguredOwnerEmail");

// src/server/realtimePublisher.ts
var REALTIME_CHANNEL = "omnibazaar";
var REALTIME_HUB_INSTANCE = "global";
function getHubNamespace(env) {
  const candidate = env ? env.REALTIME_HUB : void 0;
  if (!candidate || typeof candidate !== "object") return null;
  const namespace = candidate;
  if (typeof namespace.idFromName !== "function" || typeof namespace.get !== "function") return null;
  return namespace;
}
__name(getHubNamespace, "getHubNamespace");
function hasRealtimeHub(env) {
  return Boolean(getHubNamespace(env));
}
__name(hasRealtimeHub, "hasRealtimeHub");
function getRealtimeSettings(env) {
  const isEdge = Boolean(env?.CF_PAGES) || Boolean(readEnv("VERCEL", env));
  const webSocketAvailable = hasRealtimeHub(env) || !isEdge;
  return {
    mode: webSocketAvailable ? "websocket" : "polling",
    channel: REALTIME_CHANNEL
  };
}
__name(getRealtimeSettings, "getRealtimeSettings");
async function publishRealtimeEvent(env, message) {
  const hub = getHubNamespace(env);
  if (!hub) return;
  try {
    const stub = hub.get(hub.idFromName(REALTIME_HUB_INSTANCE));
    await stub.fetch("https://realtime-hub/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message)
    });
  } catch (error) {
    console.warn("Realtime broadcast failed:", error);
  }
}
__name(publishRealtimeEvent, "publishRealtimeEvent");

// src/server/govKycService.ts
var OFFICIAL_URLS = {
  dl: "https://sarathi.parivahan.gov.in/",
  rc: "https://parivahan.gov.in/parivahan/",
  identity: "https://www.digilocker.gov.in/"
};
function readEnvValue(key, env) {
  const fromBinding = env?.[key];
  const fromProc = typeof process !== "undefined" && process?.env ? process.env[key] : void 0;
  const raw = typeof fromBinding === "string" && fromBinding.trim() ? fromBinding : fromProc || "";
  return raw.trim().replace(/^["']|["']$/g, "");
}
__name(readEnvValue, "readEnvValue");
function getGovKycConfig(env) {
  const apiKey = readEnvValue("KYC_API_KEY", env);
  const clientId = readEnvValue("KYC_CLIENT_ID", env);
  const clientSecret = readEnvValue("KYC_CLIENT_SECRET", env);
  const explicitProvider = readEnvValue("KYC_PROVIDER", env).toLowerCase();
  const explicitBaseUrl = readEnvValue("KYC_API_BASE_URL", env).replace(/\/+$/, "");
  const hasCredentials = Boolean(apiKey || clientId && clientSecret);
  const provider = explicitProvider || (hasCredentials && explicitBaseUrl ? "custom" : hasCredentials ? "surepass" : "none");
  const defaultBaseUrl = provider === "surepass" ? "https://kyc-api.surepass.io" : provider === "cashfree" ? "https://api.cashfree.com/verification" : "";
  const baseUrl = explicitBaseUrl || defaultBaseUrl;
  const configured = Boolean(hasCredentials && baseUrl && provider !== "none");
  const dlPath = readEnvValue("KYC_DL_PATH", env) || (provider === "surepass" ? "/api/v1/driving-license/driving-license" : provider === "cashfree" ? "/driving-license" : "/driving-license/verify");
  const rcPath = readEnvValue("KYC_RC_PATH", env) || (provider === "surepass" ? "/api/v1/rc/rc-full" : provider === "cashfree" ? "/vehicle-rc" : "/vehicle-rc/verify");
  const identityPath = readEnvValue("KYC_IDENTITY_PATH", env);
  const autoDecideRaw = readEnvValue("KYC_AUTO_DECIDE", env).toLowerCase();
  const autoDecide = autoDecideRaw !== "false";
  const requireIdentityApi = readEnvValue("KYC_REQUIRE_IDENTITY_API", env).toLowerCase() === "true";
  return {
    configured,
    provider,
    baseUrl,
    apiKey,
    clientId,
    clientSecret,
    dlPath,
    rcPath,
    identityPath,
    autoDecide,
    requireIdentityApi
  };
}
__name(getGovKycConfig, "getGovKycConfig");
function normalizeName(value) {
  return value.toUpperCase().replace(/\b(MR|MRS|MS|SHRI|SRI|SMT|DR|KUMAR)\b\.?/g, " ").replace(/[^A-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
__name(normalizeName, "normalizeName");
function namesLikelyMatch(expectedName, govName) {
  const a = normalizeName(expectedName);
  const b = normalizeName(govName);
  if (!a || !b) return true;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const aTokens = a.split(" ").filter((t) => t.length >= 2);
  const bTokens = b.split(" ").filter((t) => t.length >= 2);
  if (aTokens.length === 0 || bTokens.length === 0) return true;
  const overlap = aTokens.filter((t) => bTokens.includes(t)).length;
  return overlap / Math.min(aTokens.length, bTokens.length) >= 0.5;
}
__name(namesLikelyMatch, "namesLikelyMatch");
function parsePossibleDate(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const dt = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
__name(parsePossibleDate, "parsePossibleDate");
function isDateExpired(raw) {
  const dt = parsePossibleDate(raw);
  if (!dt) return { expired: false, formatted: "" };
  const today = /* @__PURE__ */ new Date();
  today.setHours(0, 0, 0, 0);
  return {
    expired: dt.getTime() < today.getTime(),
    formatted: dt.toISOString().slice(0, 10)
  };
}
__name(isDateExpired, "isDateExpired");
function buildProviderHeaders(config) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json"
  };
  if (config.provider === "cashfree") {
    if (config.clientId) headers["x-client-id"] = config.clientId;
    if (config.clientSecret) headers["x-client-secret"] = config.clientSecret;
    if (config.apiKey && !config.clientSecret) headers.Authorization = `Bearer ${config.apiKey}`;
  } else {
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
      headers["x-api-key"] = config.apiKey;
    }
    if (config.clientId) headers["x-client-id"] = config.clientId;
    if (config.clientSecret) headers["x-client-secret"] = config.clientSecret;
  }
  return headers;
}
__name(buildProviderHeaders, "buildProviderHeaders");
function extractPayload(json2) {
  if (!json2 || typeof json2 !== "object") return {};
  return json2.data && typeof json2.data === "object" ? json2.data : json2;
}
__name(extractPayload, "extractPayload");
async function callProviderPost(url, headers, payload) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1e4);
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    }).finally(() => clearTimeout(timeout));
    const json2 = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json: json2 };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { ok: false, status: 0, json: {}, networkError: msg };
  }
}
__name(callProviderPost, "callProviderPost");
async function verifyDrivingLicenseWithProvider(config, input) {
  const compactDl = input.drivingLicense.toUpperCase().replace(/[\s-]/g, "");
  const body = config.provider === "surepass" ? { id_number: compactDl, ...input.dob ? { dob: input.dob } : {} } : config.provider === "cashfree" ? { dl_number: compactDl, ...input.dob ? { dob: input.dob } : {} } : {
    drivingLicense: input.drivingLicense,
    idNumber: compactDl,
    fullName: input.fullName,
    ...input.dob ? { dob: input.dob } : {}
  };
  const result = await callProviderPost(
    `${config.baseUrl}${config.dlPath}`,
    buildProviderHeaders(config),
    body
  );
  if (result.networkError) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Could not reach verification gateway (${result.networkError}). Kept pending for manual review.`,
      officialUrl: OFFICIAL_URLS.dl
    };
  }
  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();
  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Verification gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}. Check KYC_API_KEY configuration.`,
      officialUrl: OFFICIAL_URLS.dl
    };
  }
  const explicitlyInvalid = result.status === 404 || result.status === 422 || result.json?.success === false || data?.valid === false || String(data?.status || "").toUpperCase() === "INVALID" || String(data?.status || "").toUpperCase() === "NOT_FOUND";
  if (explicitlyInvalid) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: message || "Driving license could not be verified on Sarathi / Parivahan.",
      officialUrl: OFFICIAL_URLS.dl
    };
  }
  const dlStatus = String(
    data?.dl_status || data?.status || data?.license_status || data?.validity_status || ""
  ).toUpperCase().trim();
  if (dlStatus && /(EXPIRED|SUSPENDED|REVOKED|CANCELLED|INACTIVE|BLOCKED|DISQUALIFIED)/.test(dlStatus)) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Driving license status reported as ${dlStatus} on Sarathi / Parivahan.`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  const expiryRaw = data?.doe || data?.expiry_date || data?.validity?.non_transport || data?.dl_validity?.non_transport?.to;
  const expiryCheck = isDateExpired(expiryRaw);
  if (expiryCheck.expired) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Driving license expired on ${expiryCheck.formatted}.`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  const govName = String(data?.name || data?.holder_name || data?.full_name || "").trim();
  if (govName && !namesLikelyMatch(input.fullName, govName)) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Name on Driving License ("${govName}") does not match applicant name ("${input.fullName}").`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  if (!result.ok) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Unexpected gateway response (HTTP ${result.status})${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.dl
    };
  }
  return {
    key: "driving_license",
    label: "Driving License (DL)",
    platform: "Sarathi / Parivahan",
    status: "verified",
    detail: `Verified active via ${config.provider}${govName ? ` (Holder: ${govName})` : ""}${expiryCheck.formatted ? ` \xB7 Valid till ${expiryCheck.formatted}` : ""}.`,
    officialUrl: OFFICIAL_URLS.dl,
    referenceId: typeof data?.client_id === "string" ? data.client_id : typeof data?.reference_id === "string" ? data.reference_id : void 0
  };
}
__name(verifyDrivingLicenseWithProvider, "verifyDrivingLicenseWithProvider");
async function verifyVehicleRcWithProvider(config, input) {
  const compactRc = input.vehicleNumber.toUpperCase().replace(/[\s-]/g, "");
  const body = config.provider === "surepass" ? { id_number: compactRc } : config.provider === "cashfree" ? { vehicle_number: compactRc } : {
    vehicleNumber: input.vehicleNumber,
    idNumber: compactRc,
    fullName: input.fullName
  };
  const result = await callProviderPost(
    `${config.baseUrl}${config.rcPath}`,
    buildProviderHeaders(config),
    body
  );
  if (result.networkError) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Could not reach verification gateway (${result.networkError}). Kept pending for manual review.`,
      officialUrl: OFFICIAL_URLS.rc
    };
  }
  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();
  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Verification gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}. Check KYC_API_KEY configuration.`,
      officialUrl: OFFICIAL_URLS.rc
    };
  }
  const explicitlyInvalid = result.status === 404 || result.status === 422 || result.json?.success === false || data?.valid === false || String(data?.status || "").toUpperCase() === "INVALID" || String(data?.status || "").toUpperCase() === "NOT_FOUND";
  if (explicitlyInvalid) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: message || "Vehicle RC number not found on Vahan / Parivahan.",
      officialUrl: OFFICIAL_URLS.rc
    };
  }
  const rcStatus = String(data?.rc_status || data?.status || "").toUpperCase().trim();
  const blacklistStatus = String(data?.blacklist_status || "").toUpperCase().trim();
  if (blacklistStatus && !["NA", "N/A", "NONE", "NO", "CLEAN", "FALSE"].includes(blacklistStatus)) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle RC is flagged / blacklisted (${blacklistStatus}) on Vahan / Parivahan.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  if (rcStatus && /(CANCELLED|SUSPENDED|STOLEN|INACTIVE|SCRAPPED|EXPIRED)/.test(rcStatus)) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle RC status reported as ${rcStatus} on Vahan / Parivahan.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  const fitCheck = isDateExpired(data?.fit_up_to || data?.rc_expiry_date || data?.fitness_upto);
  if (fitCheck.expired) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle fitness / RC expired on ${fitCheck.formatted}.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : void 0
    };
  }
  if (!result.ok) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Unexpected gateway response (HTTP ${result.status})${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.rc
    };
  }
  const ownerName = String(data?.owner_name || "").trim();
  return {
    key: "vehicle_rc",
    label: "Vehicle Registration (RC)",
    platform: "Vahan / Parivahan",
    status: "verified",
    detail: `Verified active RC via ${config.provider}${ownerName ? ` (Owner: ${ownerName})` : ""}${fitCheck.formatted ? ` \xB7 Fit till ${fitCheck.formatted}` : ""}.`,
    officialUrl: OFFICIAL_URLS.rc,
    referenceId: typeof data?.client_id === "string" ? data.client_id : typeof data?.reference_id === "string" ? data.reference_id : void 0
  };
}
__name(verifyVehicleRcWithProvider, "verifyVehicleRcWithProvider");
async function verifyIdentityWithProvider(config, input) {
  if (!config.identityPath) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: config.requireIdentityApi ? "unconfigured" : "skipped",
      detail: config.requireIdentityApi ? "Set KYC_IDENTITY_PATH for DigiLocker identity verification." : "Masked last 4 digits checked locally. Configure KYC_IDENTITY_PATH for DigiLocker e-KYC verification.",
      officialUrl: OFFICIAL_URLS.identity
    };
  }
  const result = await callProviderPost(
    `${config.baseUrl}${config.identityPath}`,
    buildProviderHeaders(config),
    {
      fullName: input.fullName,
      phone: input.phone,
      aadhaarMasked: input.aadhaarMasked,
      aadhaarLast4: input.aadhaarMasked.slice(-4)
    }
  );
  if (result.networkError) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Could not reach DigiLocker gateway (${result.networkError}).`,
      officialUrl: OFFICIAL_URLS.identity
    };
  }
  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();
  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Identity gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.identity
    };
  }
  const failed = result.status === 404 || result.status === 422 || result.json?.success === false || data?.valid === false || data?.verified === false;
  if (failed) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "failed",
      detail: message || "Identity / Aadhaar could not be verified via DigiLocker.",
      officialUrl: OFFICIAL_URLS.identity
    };
  }
  if (!result.ok) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Unexpected identity gateway response (HTTP ${result.status}).`,
      officialUrl: OFFICIAL_URLS.identity
    };
  }
  return {
    key: "identity_aadhaar",
    label: "Identity / Aadhaar (Masked)",
    platform: "DigiLocker / UIDAI",
    status: "verified",
    detail: `Verified via DigiLocker (${config.provider}).`,
    officialUrl: OFFICIAL_URLS.identity,
    referenceId: typeof data?.reference_id === "string" ? data.reference_id : typeof data?.client_id === "string" ? data.client_id : void 0
  };
}
__name(verifyIdentityWithProvider, "verifyIdentityWithProvider");
async function runGovernmentVerification(rider, env) {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const config = getGovKycConfig(env);
  const format = validateRiderDocuments({
    fullName: rider.fullName,
    phone: rider.phone,
    vehicleType: rider.vehicleType,
    vehicleNumber: rider.vehicleNumber,
    drivingLicense: rider.drivingLicense,
    aadhaarNumber: rider.aadhaarNumber
  });
  const isBicycle = rider.vehicleType === "bicycle";
  if (!format.valid) {
    const findCheck = /* @__PURE__ */ __name((k) => format.checks.find((c) => c.key === k), "findCheck");
    const dlFormat = findCheck("drivingLicense");
    const rcFormat = findCheck("vehicleNumber");
    const idFormat = findCheck("aadhaar");
    const checks2 = [
      {
        key: "driving_license",
        label: "Driving License (DL)",
        platform: "Sarathi / Parivahan",
        status: isBicycle ? "skipped" : dlFormat?.valid ? "unconfigured" : "failed",
        detail: isBicycle ? "Exempt for bicycle / electric cycle riders." : dlFormat?.valid ? "Format looks valid; government check skipped until other format errors are fixed." : dlFormat?.detail || "Invalid Driving License format.",
        officialUrl: OFFICIAL_URLS.dl
      },
      {
        key: "vehicle_rc",
        label: "Vehicle Registration (RC)",
        platform: "Vahan / Parivahan",
        status: isBicycle ? "skipped" : rcFormat?.valid ? "unconfigured" : "failed",
        detail: isBicycle ? "Exempt for bicycle / electric cycle riders." : rcFormat?.valid ? "Format looks valid; government check skipped until other format errors are fixed." : rcFormat?.detail || "Invalid Vehicle RC format.",
        officialUrl: OFFICIAL_URLS.rc
      },
      {
        key: "identity_aadhaar",
        label: "Identity / Aadhaar (Masked)",
        platform: "DigiLocker / UIDAI",
        status: idFormat?.valid ? "unconfigured" : "failed",
        detail: idFormat?.valid ? "Masked last 4 digits format looks valid." : idFormat?.detail || "Invalid Aadhaar last 4 digits.",
        officialUrl: OFFICIAL_URLS.identity
      }
    ];
    return {
      configured: config.configured,
      provider: config.configured ? config.provider : "none",
      overallStatus: "rejected",
      checkedAt,
      summary: format.issues.join(" "),
      checks: checks2
    };
  }
  if (!config.configured) {
    const checks2 = [
      {
        key: "driving_license",
        label: "Driving License (DL)",
        platform: "Sarathi / Parivahan",
        status: isBicycle ? "skipped" : "unconfigured",
        detail: isBicycle ? "Exempt for bicycle / electric cycle riders." : "Format valid. Live Parivahan API is not connected yet \u2014 verify manually on Sarathi or configure KYC_API_KEY in server env.",
        officialUrl: OFFICIAL_URLS.dl
      },
      {
        key: "vehicle_rc",
        label: "Vehicle Registration (RC)",
        platform: "Vahan / Parivahan",
        status: isBicycle ? "skipped" : "unconfigured",
        detail: isBicycle ? "Exempt for bicycle / electric cycle riders." : "Format valid. Live Vahan API is not connected yet \u2014 verify manually on Parivahan or configure KYC_API_KEY in server env.",
        officialUrl: OFFICIAL_URLS.rc
      },
      {
        key: "identity_aadhaar",
        label: "Identity / Aadhaar (Masked)",
        platform: "DigiLocker / UIDAI",
        status: "unconfigured",
        detail: "Masked last 4 digits valid. Live DigiLocker API is not connected yet \u2014 verify identity via DigiLocker or call before approving.",
        officialUrl: OFFICIAL_URLS.identity
      }
    ];
    return {
      configured: false,
      provider: "none",
      overallStatus: "pending_manual",
      checkedAt,
      summary: "All document formats passed. Live government verification API is not connected yet (set KYC_PROVIDER and KYC_API_KEY on Cloudflare Pages/server for automatic Parivahan & DigiLocker checks). Kept pending for manual review.",
      checks: checks2
    };
  }
  const [dlCheck, rcCheck, idCheck] = await Promise.all([
    isBicycle ? Promise.resolve({
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "skipped",
      detail: "Exempt for bicycle / electric cycle riders.",
      officialUrl: OFFICIAL_URLS.dl
    }) : verifyDrivingLicenseWithProvider(config, {
      fullName: rider.fullName,
      drivingLicense: format.normalizedDl,
      dob: rider.dob
    }),
    isBicycle ? Promise.resolve({
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "skipped",
      detail: "Exempt for bicycle / electric cycle riders.",
      officialUrl: OFFICIAL_URLS.rc
    }) : verifyVehicleRcWithProvider(config, {
      fullName: rider.fullName,
      vehicleNumber: format.normalizedVehicle
    }),
    verifyIdentityWithProvider(config, {
      fullName: rider.fullName,
      phone: rider.phone,
      aadhaarMasked: format.maskedAadhaar
    })
  ]);
  const checks = [dlCheck, rcCheck, idCheck];
  const failedChecks = checks.filter((c) => c.status === "failed");
  const errorOrUnconfigured = checks.filter(
    (c) => c.status === "error" || c.status === "unconfigured" && c.key !== "identity_aadhaar"
  );
  const identityBlocking = config.requireIdentityApi && (idCheck.status === "unconfigured" || idCheck.status === "error");
  if (failedChecks.length > 0) {
    return {
      configured: true,
      provider: config.provider,
      overallStatus: "rejected",
      checkedAt,
      summary: failedChecks.map((c) => `${c.platform}: ${c.detail}`).join(" "),
      checks
    };
  }
  if (errorOrUnconfigured.length > 0 || identityBlocking) {
    const reasons = [
      ...errorOrUnconfigured.map((c) => `${c.platform}: ${c.detail}`),
      ...identityBlocking ? [`${idCheck.platform}: ${idCheck.detail}`] : []
    ];
    return {
      configured: true,
      provider: config.provider,
      overallStatus: "pending_manual",
      checkedAt,
      summary: `Could not complete all automatic government checks. Kept pending for manual review. ${reasons.join(" ")}`,
      checks
    };
  }
  return {
    configured: true,
    provider: config.provider,
    overallStatus: config.autoDecide ? "approved" : "pending_manual",
    checkedAt,
    summary: config.autoDecide ? `All required checks verified via ${config.provider}. Delivery partner automatically approved.` : `All required checks verified via ${config.provider}. Ready for owner approval.`,
    checks
  };
}
__name(runGovernmentVerification, "runGovernmentVerification");

// src/server/authStore.ts
function toCredential(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email ? row.email.trim().toLowerCase() : null,
    phone: row.phone,
    fullName: row.full_name,
    passwordHash: row.password_hash
  };
}
__name(toCredential, "toCredential");
var SELECT_COLUMNS = "id, email, phone, full_name, password_hash";
async function findCredentialByEmail(db, email) {
  const row = await db.prepare(`SELECT ${SELECT_COLUMNS} FROM auth_users WHERE email = ?`).bind(email.trim().toLowerCase()).first();
  return toCredential(row);
}
__name(findCredentialByEmail, "findCredentialByEmail");
async function findCredentialByPhone(db, phone) {
  const row = await db.prepare(`SELECT ${SELECT_COLUMNS} FROM auth_users WHERE phone = ?`).bind(phone).first();
  return toCredential(row);
}
__name(findCredentialByPhone, "findCredentialByPhone");
async function insertCredential(db, record) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await db.prepare(
    "INSERT INTO auth_users (id, email, phone, full_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(
    record.id,
    record.email ? record.email.trim().toLowerCase() : null,
    record.phone,
    record.fullName,
    record.passwordHash,
    now,
    now
  ).run();
}
__name(insertCredential, "insertCredential");
async function updateCredentialProfile(db, id, patch) {
  if (patch.fullName !== void 0) {
    await db.prepare("UPDATE auth_users SET full_name = ?, updated_at = ? WHERE id = ?").bind(patch.fullName, (/* @__PURE__ */ new Date()).toISOString(), id).run();
  }
  if (patch.phone !== void 0) {
    await db.prepare("UPDATE auth_users SET phone = ?, updated_at = ? WHERE id = ?").bind(patch.phone, (/* @__PURE__ */ new Date()).toISOString(), id).run();
  }
}
__name(updateCredentialProfile, "updateCredentialProfile");

// src/server/passwordHash.ts
var PBKDF2_ITERATIONS = 12e4;
var SALT_BYTES = 16;
var HASH_BYTES = 32;
function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
__name(toBase64, "toBase64");
function fromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
__name(fromBase64, "fromBase64");
async function derivePasswordKey(password, salt, iterations) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    HASH_BYTES * 8
  );
  return new Uint8Array(bits);
}
__name(derivePasswordKey, "derivePasswordKey");
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}
__name(constantTimeEqual, "constantTimeEqual");
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derivePasswordKey(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, stored) {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 1e3) return false;
  try {
    const salt = fromBase64(parts[2]);
    const expected = fromBase64(parts[3]);
    const actual = await derivePasswordKey(password, salt, iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}
__name(verifyPassword, "verifyPassword");

// src/server/otpStore.ts
var OTP_TTL_MS = 5 * 60 * 1e3;
var MAX_OTP_ATTEMPTS = 5;
async function hashCode(phone, code) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${phone}:${code}`)
  );
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hashCode, "hashCode");
function generateOtpCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const value = new DataView(bytes.buffer).getUint32(0) % 9e5;
  return String(1e5 + value);
}
__name(generateOtpCode, "generateOtpCode");
async function saveOtp(db, phone, code) {
  const now = Date.now();
  await db.prepare(
    "INSERT INTO auth_otps (phone, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?) ON CONFLICT(phone) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, created_at = excluded.created_at"
  ).bind(phone, await hashCode(phone, code), now + OTP_TTL_MS, now).run();
}
__name(saveOtp, "saveOtp");
async function consumeOtp(db, phone, code) {
  const row = await db.prepare("SELECT code_hash, expires_at, attempts FROM auth_otps WHERE phone = ?").bind(phone).first();
  if (!row) return "missing";
  if (row.attempts >= MAX_OTP_ATTEMPTS) return "too-many";
  if (Date.now() > row.expires_at) {
    await deleteOtp(db, phone);
    return "expired";
  }
  const expected = await hashCode(phone, code);
  if (expected !== row.code_hash) {
    await db.prepare("UPDATE auth_otps SET attempts = attempts + 1 WHERE phone = ?").bind(phone).run();
    return "invalid";
  }
  await deleteOtp(db, phone);
  return "ok";
}
__name(consumeOtp, "consumeOtp");
async function deleteOtp(db, phone) {
  await db.prepare("DELETE FROM auth_otps WHERE phone = ?").bind(phone).run();
}
__name(deleteOtp, "deleteOtp");

// src/server/smsSender.ts
function hasTwilio(env) {
  return Boolean(
    readEnv("TWILIO_ACCOUNT_SID", env) && readEnv("TWILIO_AUTH_TOKEN", env) && readEnv("TWILIO_FROM_NUMBER", env)
  );
}
__name(hasTwilio, "hasTwilio");
function getSmsSettings(env) {
  const twilio = hasTwilio(env);
  const explicitEcho = readEnv("OTP_ECHO_CODES", env).toLowerCase() === "true";
  const isProduction = readEnv("NODE_ENV", env) === "production" || Boolean(env?.CF_PAGES);
  return {
    configured: twilio,
    provider: twilio ? "twilio" : null,
    echoCodes: explicitEcho || !twilio && !isProduction
  };
}
__name(getSmsSettings, "getSmsSettings");
async function sendSmsCode(env, phone, code) {
  if (!hasTwilio(env)) {
    return { sent: false, error: "No SMS provider is configured." };
  }
  const accountSid = readEnv("TWILIO_ACCOUNT_SID", env);
  const authToken = readEnv("TWILIO_AUTH_TOKEN", env);
  const fromNumber = readEnv("TWILIO_FROM_NUMBER", env);
  const body = new URLSearchParams({
    To: phone,
    From: fromNumber,
    Body: `${code} is your Omnibazaar verification code. It expires in 5 minutes.`
  });
  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body
      }
    );
    if (!res.ok) {
      const details = await res.text().catch(() => "");
      console.warn("Twilio OTP send failed:", res.status, details);
      return { sent: false, error: "Could not deliver the verification code right now." };
    }
    return { sent: true };
  } catch (error) {
    console.warn("Twilio OTP send error:", error);
    return { sent: false, error: "Could not deliver the verification code right now." };
  }
}
__name(sendSmsCode, "sendSmsCode");

// src/server/rateLimit.ts
var buckets = /* @__PURE__ */ new Map();
var MAX_TRACKED_KEYS = 5e3;
function consumeRateLimit(key, limit, windowMs) {
  const now = Date.now();
  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}
__name(consumeRateLimit, "consumeRateLimit");
function clearRateLimit(key) {
  buckets.delete(key);
}
__name(clearRateLimit, "clearRateLimit");

// src/server/sessionCookies.ts
var SESSION_COOKIE_NAME = "fb_session";
var OWNER_SESSION_COOKIE_NAME = "fb_owner_session";
var SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
function getHeader(headers, name) {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && typeof v === "string") {
      return v;
    }
  }
  return "";
}
__name(getHeader, "getHeader");
function getSessionSecret(env) {
  return readEnv("SESSION_SECRET", env).trim();
}
__name(getSessionSecret, "getSessionSecret");
function missingSessionSecretResponse() {
  return {
    status: 503,
    body: {
      success: false,
      authorized: false,
      error: "Sign-in is unavailable because SESSION_SECRET is not configured for this deployment."
    }
  };
}
__name(missingSessionSecretResponse, "missingSessionSecretResponse");
function unauthorizedResponse() {
  return {
    status: 403,
    body: {
      authorized: false,
      error: "Access Denied. You are not authorized."
    }
  };
}
__name(unauthorizedResponse, "unauthorizedResponse");
function isSecureRequest(headers) {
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
__name(isSecureRequest, "isSecureRequest");
function buildCookieAttrs(headers, maxAge) {
  const secure = isSecureRequest(headers);
  if (!secure) {
    return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
  }
  const fetchSite = getHeader(headers, "sec-fetch-site").toLowerCase();
  const origin = getHeader(headers, "origin").toLowerCase();
  const host = getHeader(headers, "host").toLowerCase();
  const isCrossSite = fetchSite === "cross-site" || Boolean(origin && host && !origin.includes(`://${host}`));
  const sameSite = isCrossSite ? "None" : "Lax";
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=${sameSite}; Secure`;
}
__name(buildCookieAttrs, "buildCookieAttrs");
function parseCookieHeader(cookieHeader, name) {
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
__name(parseCookieHeader, "parseCookieHeader");
async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hmacSha256Hex, "hmacSha256Hex");
function toBase64Url(input) {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(toBase64Url, "toBase64Url");
function fromBase64Url(b64u) {
  try {
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - b64.length % 4) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}
__name(fromBase64Url, "fromBase64Url");
function constantTimeEqual2(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
__name(constantTimeEqual2, "constantTimeEqual");
async function signPayload(payload, env) {
  const secret = getSessionSecret(env);
  if (!secret) return null;
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, encoded);
  return `${encoded}.${sig}`;
}
__name(signPayload, "signPayload");
async function readSignedPayload(raw, env) {
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;
  const payload = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payload || !sig) return null;
  const secret = getSessionSecret(env);
  if (!secret) return null;
  const expected = await hmacSha256Hex(secret, payload);
  if (!constantTimeEqual2(sig, expected)) return null;
  const decodedJson = fromBase64Url(payload);
  if (!decodedJson) return null;
  try {
    const parsed = JSON.parse(decodedJson);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
__name(readSignedPayload, "readSignedPayload");
async function createSessionCookieHeader(userId, headers, env) {
  const exp = Math.floor(Date.now() / 1e3) + SESSION_TTL_SECONDS;
  const value = await signPayload({ uid: userId, exp }, env);
  if (!value) throw new Error("SESSION_SECRET is not configured.");
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}
__name(createSessionCookieHeader, "createSessionCookieHeader");
function clearSessionCookieHeader(headers) {
  return `${SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}
__name(clearSessionCookieHeader, "clearSessionCookieHeader");
async function readVerifiedSessionUserId(headers, env) {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), SESSION_COOKIE_NAME);
  if (!raw) return null;
  const parsed = await readSignedPayload(raw, env);
  if (!parsed) return null;
  const uid = typeof parsed.uid === "string" ? parsed.uid : "";
  const exp = typeof parsed.exp === "number" ? parsed.exp : 0;
  if (!uid || !exp || exp < Math.floor(Date.now() / 1e3)) return null;
  return uid;
}
__name(readVerifiedSessionUserId, "readVerifiedSessionUserId");
async function createOwnerSessionCookieHeader(owner, headers, env) {
  const exp = Math.floor(Date.now() / 1e3) + SESSION_TTL_SECONDS;
  const value = await signPayload(
    { uid: owner.uid, email: owner.email, name: owner.name, role: "admin", exp },
    env
  );
  if (!value) throw new Error("SESSION_SECRET is not configured.");
  return `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; ${buildCookieAttrs(headers, SESSION_TTL_SECONDS)}`;
}
__name(createOwnerSessionCookieHeader, "createOwnerSessionCookieHeader");
function clearOwnerSessionCookieHeader(headers) {
  return `${OWNER_SESSION_COOKIE_NAME}=; ${buildCookieAttrs(headers, 0)}`;
}
__name(clearOwnerSessionCookieHeader, "clearOwnerSessionCookieHeader");
async function readVerifiedOwnerSessionCookie(headers, ownerEmail, env) {
  const raw = parseCookieHeader(getHeader(headers, "cookie"), OWNER_SESSION_COOKIE_NAME);
  if (!raw) return null;
  const parsed = await readSignedPayload(raw, env);
  if (!parsed) return null;
  const email = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
  const exp = typeof parsed.exp === "number" ? parsed.exp : 0;
  if (parsed.role !== "admin" || typeof parsed.uid !== "string" || !email || exp < Math.floor(Date.now() / 1e3) || email !== ownerEmail) {
    return null;
  }
  return {
    uid: parsed.uid,
    email,
    name: typeof parsed.name === "string" && parsed.name ? parsed.name : "Marketplace Owner"
  };
}
__name(readVerifiedOwnerSessionCookie, "readVerifiedOwnerSessionCookie");
async function verifyOwnerRequest(headers, env) {
  const ownerEmail = getConfiguredOwnerEmail(env);
  if (!ownerEmail) return { authorized: false };
  const owner = await readVerifiedOwnerSessionCookie(headers, ownerEmail, env);
  if (!owner) return { authorized: false };
  return { authorized: true, ...owner };
}
__name(verifyOwnerRequest, "verifyOwnerRequest");

// src/server/authRoutes.ts
var AUTH_ROUTE_PATHS = [
  "/api/auth/me",
  "/api/auth/logout",
  "/api/auth/switch-role",
  "/api/auth/config",
  "/api/auth/oauth/google",
  "/api/auth/otp/send",
  "/api/auth/otp/verify",
  "/api/auth/email/login",
  "/api/auth/email/signup",
  "/api/owner/login",
  "/api/owner/logout",
  "/api/owner/verify"
];
function isAuthRoute(pathname) {
  return AUTH_ROUTE_PATHS.includes(pathname);
}
__name(isAuthRoute, "isAuthRoute");
function json(status, body, headers) {
  return headers ? { status, body, headers } : { status, body };
}
__name(json, "json");
function normalizeIndianPhone(phone) {
  const digits = phone.replace(/\D/g, "");
  const nationalNumber = digits.length === 10 ? digits : digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : "";
  return nationalNumber ? `+91${nationalNumber}` : null;
}
__name(normalizeIndianPhone, "normalizeIndianPhone");
function phoneDigits(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}
__name(phoneDigits, "phoneDigits");
function findSupplierByEmail(email) {
  const lower = email.trim().toLowerCase();
  return marketplaceDb.getSuppliers().find((s) => (s.email || "").trim().toLowerCase() === lower);
}
__name(findSupplierByEmail, "findSupplierByEmail");
var currentActiveRole = "customer";
function resolveSignedInProfiles(user, matchedSupplier, matchedRider) {
  const supplierShops = marketplaceDb.getSuppliersByUserId(user.id);
  const supplierProfile = supplierShops[0] || matchedSupplier || null;
  const riderProfile = marketplaceDb.getRiderByUserId(user.id) || matchedRider || null;
  const finalRole = supplierProfile ? "supplier" : riderProfile ? "delivery" : user.role || "customer";
  return {
    user: { ...user, role: finalRole },
    supplierProfile,
    supplierShops: supplierShops.length > 0 ? supplierShops : supplierProfile ? [supplierProfile] : [],
    riderProfile
  };
}
__name(resolveSignedInProfiles, "resolveSignedInProfiles");
async function respondSignedIn(user, headers, env, matchedSupplier, matchedRider) {
  const profiles = resolveSignedInProfiles(user, matchedSupplier, matchedRider);
  const sessionCookie = await createSessionCookieHeader(user.id, headers, env);
  return {
    status: 200,
    headers: { "Set-Cookie": sessionCookie },
    body: { success: true, ...profiles }
  };
}
__name(respondSignedIn, "respondSignedIn");
async function ensurePhoneCredential(db, user, phone) {
  const existing = await findCredentialByPhone(db, phone);
  if (existing) {
    if (existing.id !== user.id) {
      await updateCredentialProfile(db, existing.id, { phone: null });
    }
    return;
  }
  await insertCredential(db, {
    id: user.id,
    email: null,
    phone,
    fullName: user.fullName,
    passwordHash: "otp-only"
  });
}
__name(ensurePhoneCredential, "ensurePhoneCredential");
async function handleAuthRoutes(input) {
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
      riderProfile: null
    };
    if (!sessionUid) return json(200, anonymous);
    const user = marketplaceDb.getUserById(sessionUid);
    if (!user) {
      return json(200, anonymous, { "Set-Cookie": clearSessionCookieHeader(headers) });
    }
    const digits = phoneDigits(user.phone);
    const emailLower = String(user.email || "").trim().toLowerCase();
    const supplierShopsByUser = marketplaceDb.getSuppliersByUserId(user.id);
    const matchedSupplier = supplierShopsByUser[0] || marketplaceDb.getSuppliers().find(
      (s) => emailLower && (s.email || "").trim().toLowerCase() === emailLower || digits.length === 10 && phoneDigits(s.phone) === digits
    ) || null;
    const riderProfile = marketplaceDb.getRiderByUserId(user.id) || marketplaceDb.getRiders().find(
      (r) => digits.length === 10 && phoneDigits(r.phone) === digits
    ) || null;
    const finalRole = matchedSupplier ? "supplier" : riderProfile ? "delivery" : "customer";
    return json(200, {
      authenticated: true,
      user: { ...user, role: finalRole },
      activeRole: finalRole,
      supplierProfile: matchedSupplier,
      supplierShops: supplierShopsByUser.length > 0 ? supplierShopsByUser : matchedSupplier ? [matchedSupplier] : [],
      riderProfile
    });
  }
  if (method === "POST" && pathname === "/api/auth/logout") {
    return json(200, { success: true }, { "Set-Cookie": clearSessionCookieHeader(headers) });
  }
  if (method === "POST" && pathname === "/api/auth/switch-role") {
    const { role } = body || {};
    if (role === "admin") {
      return json(403, { error: "Access Denied. You are not authorized." });
    }
    if (!["customer", "supplier", "delivery"].includes(role)) {
      return json(400, { error: "Invalid role specified." });
    }
    currentActiveRole = role;
    const user = marketplaceDb.getUserByRole(currentActiveRole);
    return json(200, { success: true, activeRole: currentActiveRole, user });
  }
  if (method === "GET" && pathname === "/api/auth/config") {
    const db = resolveDatabase(env);
    const sms = getSmsSettings(env);
    const signInReady = Boolean(db) && Boolean(getSessionSecret(env));
    return json(200, {
      emailEnabled: true,
      googleEnabled: false,
      phoneEnabled: signInReady && (sms.configured || sms.echoCodes),
      signupEnabled: signInReady
    });
  }
  if (method === "POST" && pathname === "/api/auth/oauth/google") {
    return json(400, {
      success: false,
      error: "Google sign-in is not configured for this deployment. Please sign in with your email and password."
    });
  }
  if (method === "POST" && pathname === "/api/auth/otp/send") {
    const { phone } = body || {};
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    if (!normalizedPhone) {
      return json(400, { error: "Please provide a valid 10-digit Indian mobile number." });
    }
    const db = resolveDatabase(env);
    if (!db || !getSessionSecret(env)) {
      return json(503, {
        error: "Mobile sign-in is temporarily unavailable. Please use email and password."
      });
    }
    if (!consumeRateLimit(`otp-send:${normalizedPhone}`, 5, 10 * 6e4)) {
      return json(429, {
        error: "Too many verification-code requests. Please wait a moment before trying again."
      });
    }
    const sms = getSmsSettings(env);
    if (!sms.configured && !sms.echoCodes) {
      return json(503, {
        error: "Mobile OTP sign-in is not configured for this deployment. Please sign in with your email and password."
      });
    }
    const code = generateOtpCode();
    await saveOtp(db, normalizedPhone, code);
    if (sms.configured) {
      const delivered = await sendSmsCode(env, normalizedPhone, code);
      if (!delivered.sent) {
        return json(503, {
          error: delivered.error || "Unable to send a verification code right now."
        });
      }
    } else {
      console.log(`[otp] Verification code for ${normalizedPhone}: ${code}`);
    }
    return json(200, {
      success: true,
      phone: normalizedPhone,
      message: `Verification code sent to ${normalizedPhone}.`,
      ...sms.configured ? {} : { devCode: code }
    });
  }
  if (method === "POST" && pathname === "/api/auth/otp/verify") {
    const { phone, otp, fullName } = body || {};
    const normalizedPhone = normalizeIndianPhone(String(phone || ""));
    const token = String(otp || "").trim();
    if (!normalizedPhone || !/^\d{4,8}$/.test(token)) {
      return json(400, { error: "Enter a valid Indian mobile number and verification code." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, {
        error: "Authentication service is temporarily unavailable. Please try again later."
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    if (!consumeRateLimit(`otp-verify:${normalizedPhone}`, 15, 10 * 6e4)) {
      return json(429, {
        error: "Too many verification attempts. Wait before requesting another code."
      });
    }
    const result = await consumeOtp(db, normalizedPhone, token);
    if (result !== "ok") {
      if (result === "too-many") {
        return json(429, {
          error: "Too many verification attempts. Wait before requesting another code."
        });
      }
      return json(401, { error: "The verification code is invalid or expired." });
    }
    clearRateLimit(`otp-verify:${normalizedPhone}`);
    const digits = phoneDigits(normalizedPhone);
    const matchedSupplierByPhone = marketplaceDb.getSuppliers().find((s) => digits.length === 10 && phoneDigits(s.phone) === digits);
    const matchedRiderByPhone = marketplaceDb.getRiders().find((r) => digits.length === 10 && phoneDigits(r.phone) === digits);
    const detectedRole = matchedSupplierByPhone ? "supplier" : matchedRiderByPhone ? "delivery" : "customer";
    const user = marketplaceDb.upsertAuthenticatedUser(
      {
        fullName: String(fullName || "").trim() || matchedSupplierByPhone?.ownerName || matchedRiderByPhone?.fullName || "Omnibazaar Customer",
        phone: normalizedPhone,
        role: detectedRole
      },
      env
    );
    await ensurePhoneCredential(db, user, normalizedPhone);
    return respondSignedIn(user, headers, env, matchedSupplierByPhone, matchedRiderByPhone);
  }
  if (method === "POST" && pathname === "/api/auth/email/login") {
    const { email, password } = body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword) {
      return json(400, { success: false, error: "Email and password are required." });
    }
    const db = resolveDatabase(env);
    if (!db) {
      return json(503, {
        success: false,
        error: "Sign-in is temporarily unavailable. Please try again shortly."
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    if (!consumeRateLimit(`email-login:${cleanEmail}`, 20, 10 * 6e4)) {
      return json(429, {
        success: false,
        error: "Too many sign-in attempts. Please wait a moment before trying again."
      });
    }
    const invalidCredentials = {
      success: false,
      error: "Incorrect email or password. If you are new here, switch to Create Account."
    };
    try {
      const credential = await findCredentialByEmail(db, cleanEmail);
      if (!credential) {
        return json(401, invalidCredentials);
      }
      const passwordOk = await verifyPassword(cleanPassword, credential.passwordHash);
      if (!passwordOk) {
        return json(401, invalidCredentials);
      }
      clearRateLimit(`email-login:${cleanEmail}`);
      const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: credential.fullName || cleanEmail.split("@")[0] || "Omnibazaar Member",
          email: cleanEmail,
          role: matchedSupplierByEmail ? "supplier" : "customer"
        },
        env
      );
      return respondSignedIn(user, headers, env, matchedSupplierByEmail, null);
    } catch (error) {
      console.warn("Email sign-in failed:", error);
      return json(503, {
        success: false,
        error: "Unable to connect to the database right now. Please try again later."
      });
    }
  }
  if (method === "POST" && pathname === "/api/auth/email/signup") {
    const { email, password, fullName } = body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const cleanFullName = String(fullName || "").trim() || cleanEmail.split("@")[0] || "Omnibazaar Customer";
    if (!cleanEmail || !cleanEmail.includes("@") || cleanPassword.length < 6) {
      return json(400, {
        success: false,
        error: "Enter a valid email and a password of at least 6 characters."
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
        error: "Account creation is temporarily unavailable. Please try again shortly."
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    try {
      const existing = await findCredentialByEmail(db, cleanEmail);
      if (existing) {
        return json(409, {
          success: false,
          error: "An account with this email already exists. Please sign in instead."
        });
      }
      const matchedSupplierByEmail = findSupplierByEmail(cleanEmail);
      const user = marketplaceDb.upsertAuthenticatedUser(
        {
          fullName: cleanFullName,
          email: cleanEmail,
          role: matchedSupplierByEmail ? "supplier" : "customer"
        },
        env
      );
      const passwordHash = await hashPassword(cleanPassword);
      await insertCredential(db, {
        id: user.id,
        email: cleanEmail,
        phone: null,
        fullName: cleanFullName,
        passwordHash
      });
      return respondSignedIn(user, headers, env, matchedSupplierByEmail, null);
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error).toLowerCase();
      if (message.includes("unique") || message.includes("constraint")) {
        return json(409, {
          success: false,
          error: "An account with this email already exists. Please sign in instead."
        });
      }
      console.warn("Account creation failed:", error);
      return json(503, {
        success: false,
        error: "Unable to create account right now. Please try again shortly."
      });
    }
  }
  if (method === "POST" && pathname === "/api/owner/login") {
    const ownerEmail = getConfiguredOwnerEmail(env);
    if (!ownerEmail) {
      return json(503, {
        authorized: false,
        error: "Owner sign-in is not configured for this deployment."
      });
    }
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const { email, password } = body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword || cleanEmail !== ownerEmail) {
      return unauthorizedResponse();
    }
    if (!consumeRateLimit(`owner-login:${cleanEmail}`, 10, 10 * 6e4)) {
      return json(429, {
        authorized: false,
        error: "Too many sign-in attempts. Wait before trying again."
      });
    }
    const db = resolveDatabase(env);
    const envPassword = readEnv("OWNER_ADMIN_PASSWORD", env);
    try {
      let ownerUid = "usr-owner-admin";
      let ownerName = "Marketplace Owner";
      if (envPassword) {
        if (!constantTimeStringEqual(cleanPassword, envPassword)) {
          return unauthorizedResponse();
        }
      } else if (db) {
        const credential = await findCredentialByEmail(db, ownerEmail);
        if (!credential) {
          return json(503, {
            authorized: false,
            error: "Owner sign-in is not configured for this deployment. Set OWNER_ADMIN_PASSWORD or create the owner account."
          });
        }
        const passwordOk = await verifyPassword(cleanPassword, credential.passwordHash);
        if (!passwordOk) return unauthorizedResponse();
        ownerUid = credential.id;
        ownerName = credential.fullName || ownerName;
      } else {
        return json(503, {
          authorized: false,
          error: "Owner sign-in is not configured for this deployment."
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
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            status: "active"
          }
        },
        { "Set-Cookie": ownerCookie }
      );
    } catch (error) {
      console.warn("Owner sign-in failed:", error);
      return json(503, {
        authorized: false,
        error: "Unable to verify your credentials right now. Please try again later."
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
        headers: { "Set-Cookie": clearOwnerSessionCookieHeader(headers) }
      };
    }
    return json(200, {
      authorized: true,
      user: {
        id: verification.uid || "usr-owner-admin",
        role: "admin",
        phone: "",
        fullName: verification.name || "Marketplace Owner",
        email: verification.email,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        status: "active"
      }
    });
  }
  return null;
}
__name(handleAuthRoutes, "handleAuthRoutes");
function constantTimeStringEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
__name(constantTimeStringEqual, "constantTimeStringEqual");

// src/server/apiHandler.ts
async function handleApiRequest(input) {
  await marketplaceDb.ensureHydrated(input.env);
  const caller = {
    uid: await readVerifiedSessionUserId(input.headers, input.env),
    isOwner: (await verifyOwnerRequest(input.headers, input.env)).authorized
  };
  const body = input.body && typeof input.body === "object" ? { ...input.body } : input.body;
  const searchParams = new URLSearchParams(input.searchParams);
  const blocked = authorize(caller, input.method.toUpperCase(), input.pathname, searchParams, body);
  if (blocked) return blocked;
  const authResult = await handleAuthRoutes({
    method: input.method,
    pathname: input.pathname,
    headers: input.headers,
    body,
    env: input.env
  });
  if (authResult) {
    await marketplaceDb.flushPendingSave();
    return { ...authResult, body: redact(caller, input.pathname, authResult.body) };
  }
  const pendingBroadcasts = [];
  const result = await routeApiRequest({ ...input, body, searchParams, pendingBroadcasts });
  await Promise.allSettled(pendingBroadcasts);
  return { ...result, body: redact(caller, input.pathname, result.body) };
}
__name(handleApiRequest, "handleApiRequest");
async function routeApiRequest(input) {
  const { method, pathname, searchParams, headers, body, env, onBroadcast } = input;
  const upperMethod = method.toUpperCase();
  const broadcast = /* @__PURE__ */ __name((type, data) => {
    onBroadcast?.({ type, data });
    const publish = publishRealtimeEvent(env, { type, data });
    if (input.pendingBroadcasts) {
      input.pendingBroadcasts.push(publish);
    } else {
      void publish;
    }
  }, "broadcast");
  await marketplaceDb.ensureHydrated(env);
  if (upperMethod === "GET" && pathname === "/api/health") {
    const isEdge = Boolean(env?.CF_PAGES) || Boolean(readEnv("VERCEL", env));
    return {
      status: 200,
      body: {
        ok: true,
        brand: marketplaceDb.getStorefront().brandName || "Omnibazaar",
        version: "1.0.0",
        type: "Hyperlocal Quick-Commerce Marketplace",
        deliveryWindow: "5\u201310 minutes",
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
        hosting: env?.CF_PAGES ? "cloudflare" : readEnv("VERCEL", env) ? "vercel" : "node"
      }
    };
  }
  if (upperMethod === "GET" && pathname === "/api/realtime/status") {
    const isEdge = Boolean(env?.CF_PAGES) || Boolean(readEnv("VERCEL", env));
    return {
      status: 200,
      body: {
        wsConnected: !isEdge,
        mode: isEdge ? "polling" : "websocket",
        timestamp: Date.now()
      }
    };
  }
  if (upperMethod === "GET" && pathname === "/api/realtime/config") {
    return { status: 200, body: getRealtimeSettings(env) };
  }
  if (upperMethod === "GET" && pathname === "/api/storefront") {
    return { status: 200, body: marketplaceDb.getStorefront() };
  }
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
        categories: Array.isArray(b.categories) ? b.categories : void 0,
        onboardingPaid: true,
        onboardingPaymentId: paymentId,
        onboardingFeePaid: Number(b.onboardingFeePaid) || 499
      },
      env
    );
    broadcast("store:status", { supplierId: supplier.id, isOpen: supplier.isOpen });
    const sessionCookie = await createSessionCookieHeader(supplier.userId, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: { success: true, supplier }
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
    const existingRef = (b.parentSupplierId ? marketplaceDb.getSupplierById(b.parentSupplierId) : void 0) || marketplaceDb.getSuppliers()[0];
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
        onboardingPaymentId: paymentId || void 0,
        onboardingFeePaid: paymentId ? Number(b.onboardingFeePaid) || 499 : 0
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
        ...typeof b.shopName === "string" && b.shopName.trim() ? { shopName: b.shopName.trim() } : {},
        ...typeof b.address === "string" && b.address.trim() ? { address: b.address.trim() } : {},
        ...typeof b.city === "string" && b.city.trim() ? { city: b.city.trim() } : {},
        ...typeof b.pinCode === "string" && b.pinCode.trim() ? { pinCode: b.pinCode.trim() } : {},
        ...b.deliveryRadiusKm !== void 0 ? { deliveryRadiusKm: Number(b.deliveryRadiusKm) || 5 } : {},
        ...Array.isArray(b.categories) ? { categories: b.categories } : {},
        ...b.bannerUrl !== void 0 ? { bannerUrl: b.bannerUrl } : {},
        ...b.isOpen !== void 0 ? { isOpen: Boolean(b.isOpen) } : {}
      },
      env
    );
    broadcast("catalog:updated", { type: "supplier", id });
    return { status: 200, body: { success: true, supplier: updated } };
  }
  if (upperMethod === "POST" && pathname === "/api/riders/register") {
    if (!getSessionSecret(env)) return missingSessionSecretResponse();
    const b = body || {};
    const vehicleType = b.vehicleType === "bike" || b.vehicleType === "bicycle" ? b.vehicleType : "ev_scooter";
    const validation = validateRiderDocuments({
      fullName: b.fullName,
      phone: b.phone,
      vehicleType,
      vehicleNumber: b.vehicleNumber,
      drivingLicense: b.drivingLicense,
      aadhaarNumber: b.aadhaarNumber
    });
    if (!validation.valid) {
      return {
        status: 400,
        body: {
          error: validation.issues.join(" "),
          issues: validation.issues
        }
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
        aadhaarNumber: validation.maskedAadhaar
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
        dob: typeof b.dob === "string" && b.dob.trim() ? b.dob.trim() : void 0
      },
      env
    );
    const rider = marketplaceDb.applyGovVerificationResult(createdRider.id, govSummary, env) || createdRider;
    broadcast("catalog:updated", { type: "rider", id: rider.id });
    const sessionCookie = await createSessionCookieHeader(rider.userId, headers, env);
    return {
      status: 200,
      headers: { "Set-Cookie": sessionCookie },
      body: { success: true, rider, govVerification: govSummary }
    };
  }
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
        isDefault: Boolean(address.isDefault)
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
    if (kind !== "product" && kind !== "supplier" || !targetId) {
      return { status: 400, body: { error: "Valid favorite kind ('product' | 'supplier') and targetId are required." } };
    }
    const updated = marketplaceDb.toggleFavorite(userId || "usr-cust-1", kind, String(targetId), env);
    return { status: 200, body: updated };
  }
  if (upperMethod === "GET" && pathname === "/api/service-areas") {
    return { status: 200, body: marketplaceDb.getServiceAreas() };
  }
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
  if (upperMethod === "GET" && pathname === "/api/products") {
    const products = marketplaceDb.getProducts({
      categoryId: searchParams.get("categoryId") || void 0,
      supplierId: searchParams.get("supplierId") || void 0,
      search: searchParams.get("search") || void 0,
      isActiveOnly: searchParams.get("activeOnly") === "true"
    });
    return { status: 200, body: products };
  }
  if (upperMethod === "GET" && pathname.startsWith("/api/products/")) {
    const id = pathname.replace("/api/products/", "");
    const product2 = marketplaceDb.getProductById(id);
    if (!product2) return { status: 404, body: { error: "Product not found." } };
    return { status: 200, body: product2 };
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
      isActive: saved.isActive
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
    if (isActive !== void 0) prod.isActive = Boolean(isActive);
    if (availableStock !== void 0) prod.availableStock = Number(availableStock);
    marketplaceDb.save(env);
    broadcast("stock:updated", {
      productId: prod.id,
      availableStock: prod.availableStock,
      isActive: prod.isActive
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
  if (upperMethod === "GET" && pathname === "/api/orders") {
    const orders = marketplaceDb.getOrders({
      userId: searchParams.get("userId") || void 0,
      supplierId: searchParams.get("supplierId") || void 0,
      deliveryPartnerId: searchParams.get("riderId") || void 0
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
        razorpayPaymentId: mockRazorpayPaymentId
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
          isActive: prod.isActive
        });
      }
    }
    return {
      status: 200,
      body: {
        success: true,
        order: result.order,
        razorpayPaymentId: mockRazorpayPaymentId,
        message: "Prepaid payment verified. Order dispatched in real-time to supplier."
      }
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
    const supplierId = searchParams.get("supplierId") || void 0;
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
      const reason = effectiveStatus === "rejected" ? existing.verificationNotes ? `Your account was rejected: ${existing.verificationNotes}. Please fix and resubmit your details.` : "Your account was rejected. Please fix and resubmit your details for Omnibazaar review." : "Your delivery partner account is pending Omnibazaar verification. You can go online once approved.";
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
    const vehicleType = b.vehicleType === "bike" || b.vehicleType === "bicycle" ? b.vehicleType : existing.vehicleType;
    const validation = validateRiderDocuments({
      fullName: b.fullName || existing.fullName,
      phone: b.phone || existing.phone,
      vehicleType,
      vehicleNumber: b.vehicleNumber,
      drivingLicense: b.drivingLicense,
      aadhaarNumber: b.aadhaarNumber
    });
    if (!validation.valid) {
      return {
        status: 400,
        body: {
          error: validation.issues.join(" "),
          issues: validation.issues
        }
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
        aadhaarNumber: validation.maskedAadhaar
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
        dob: typeof b.dob === "string" && b.dob.trim() ? b.dob.trim() : void 0
      },
      env
    );
    const updated = marketplaceDb.applyGovVerificationResult(resubmittedRider.id, govSummary, env) || resubmittedRider;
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
      typeof stopId === "string" ? stopId : void 0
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
  if (upperMethod === "GET" && pathname === "/api/complaints") {
    const userId = searchParams.get("userId") || void 0;
    return { status: 200, body: marketplaceDb.getComplaints(userId) };
  }
  if (upperMethod === "POST" && pathname === "/api/complaints") {
    const complaint = marketplaceDb.createComplaint(body, env);
    broadcast("complaint:updated", { complaint });
    return { status: 200, body: complaint };
  }
  if (pathname.startsWith("/api/admin/")) {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    if (upperMethod === "GET" && pathname === "/api/admin/metrics") {
      return { status: 200, body: marketplaceDb.getAdminMetrics() };
    }
    if (upperMethod === "GET" && pathname === "/api/admin/tables") {
      return { status: 200, body: marketplaceDb.getFullTablesSnapshot() };
    }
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
      const saved = marketplaceDb.saveHeroSlide({ ...body || {}, id }, env);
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
    if (upperMethod === "POST" && pathname === "/api/admin/products") {
      if (!body?.name || body?.price === void 0) {
        return { status: 400, body: { error: "Product name and price are required." } };
      }
      const saved = marketplaceDb.saveProduct(body, env);
      broadcast("stock:updated", {
        productId: saved.id,
        availableStock: saved.availableStock,
        isActive: saved.isActive
      });
      return { status: 200, body: saved };
    }
    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/products/")) {
      const id = pathname.replace("/api/admin/products/", "");
      const saved = marketplaceDb.saveProduct({ ...body || {}, id }, env);
      broadcast("stock:updated", {
        productId: saved.id,
        availableStock: saved.availableStock,
        isActive: saved.isActive
      });
      return { status: 200, body: saved };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/products/")) {
      const id = pathname.replace("/api/admin/products/", "");
      const ok = marketplaceDb.deleteProduct(id, env);
      broadcast("catalog:updated", { type: "product", id });
      return { status: 200, body: { success: ok } };
    }
    if (upperMethod === "POST" && pathname === "/api/admin/suppliers") {
      const saved = marketplaceDb.saveSupplierAdmin(body || {}, env);
      broadcast("store:status", { supplierId: saved.id, isOpen: saved.isOpen });
      return { status: 200, body: saved };
    }
    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/suppliers/")) {
      const id = pathname.replace("/api/admin/suppliers/", "");
      const saved = marketplaceDb.saveSupplierAdmin({ ...body || {}, id }, env);
      broadcast("store:status", { supplierId: saved.id, isOpen: saved.isOpen });
      return { status: 200, body: saved };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/suppliers/")) {
      const id = pathname.replace("/api/admin/suppliers/", "");
      const ok = marketplaceDb.deleteSupplier(id, env);
      return { status: 200, body: { success: ok } };
    }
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
          dob: typeof body?.dob === "string" && body.dob.trim() ? body.dob.trim() : void 0
        },
        env
      );
      const updated = marketplaceDb.applyGovVerificationResult(existing.id, govSummary, env) || existing;
      broadcast("catalog:updated", { type: "rider", id: updated.id });
      return {
        status: 200,
        body: {
          success: true,
          rider: updated,
          govVerification: govSummary
        }
      };
    }
    const adminVerifyRiderMatch = pathname.match(/^\/api\/admin\/riders\/([^/]+)\/verify$/);
    if (upperMethod === "PATCH" && adminVerifyRiderMatch) {
      const id = adminVerifyRiderMatch[1];
      const decision = body?.decision;
      if (decision !== "approved" && decision !== "rejected" && decision !== "pending") {
        return {
          status: 400,
          body: { error: 'Decision must be "approved", "rejected", or "pending".' }
        };
      }
      const notes = String(body?.notes || "").trim();
      if (decision === "rejected" && notes.length < 5) {
        return {
          status: 400,
          body: { error: "Please provide a clear rejection reason (at least 5 characters) so the rider can fix their details." }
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
      const saved = marketplaceDb.saveRiderAdmin({ ...body || {}, id }, env);
      return { status: 200, body: saved };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/riders/")) {
      const id = pathname.replace("/api/admin/riders/", "");
      const ok = marketplaceDb.deleteRider(id, env);
      return { status: 200, body: { success: ok } };
    }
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
    if (upperMethod === "POST" && pathname === "/api/admin/users") {
      const saved = marketplaceDb.saveUserAdmin(body || {}, env);
      return { status: 200, body: saved };
    }
    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/users/")) {
      const id = pathname.replace("/api/admin/users/", "");
      const saved = marketplaceDb.saveUserAdmin({ ...body || {}, id }, env);
      return { status: 200, body: saved };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/users/")) {
      const id = pathname.replace("/api/admin/users/", "");
      const ok = marketplaceDb.deleteUser(id, env);
      return { status: 200, body: { success: ok } };
    }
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
    if ((upperMethod === "PATCH" || upperMethod === "PUT") && pathname.startsWith("/api/admin/complaints/")) {
      const id = pathname.replace("/api/admin/complaints/", "");
      const comp = upperMethod === "PATCH" ? marketplaceDb.updateComplaintStatus(id, body?.status, body?.notes, env) : marketplaceDb.updateComplaintAdmin(id, body || {}, env);
      if (!comp) return { status: 404, body: { error: "Complaint not found." } };
      broadcast("complaint:updated", { complaint: comp });
      return { status: 200, body: comp };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/complaints/")) {
      const id = pathname.replace("/api/admin/complaints/", "");
      const ok = marketplaceDb.deleteComplaint(id, env);
      return { status: 200, body: { success: ok } };
    }
    if (upperMethod === "POST" && pathname === "/api/admin/service-areas") {
      const saved = marketplaceDb.saveServiceArea(body || {}, env);
      return { status: 200, body: saved };
    }
    if (upperMethod === "PUT" && pathname.startsWith("/api/admin/service-areas/")) {
      const id = pathname.replace("/api/admin/service-areas/", "");
      const saved = marketplaceDb.saveServiceArea({ ...body || {}, id }, env);
      return { status: 200, body: saved };
    }
    if (upperMethod === "DELETE" && pathname.startsWith("/api/admin/service-areas/")) {
      const id = pathname.replace("/api/admin/service-areas/", "");
      const ok = marketplaceDb.deleteServiceArea(id, env);
      return { status: 200, body: { success: ok } };
    }
  }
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
          currency: "INR"
        }
      };
    }
    try {
      const auth = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          currency: "INR",
          receipt: `rcpt_${Date.now()}`,
          payment_capture: 1
        })
      });
      const rzpData = await rzpRes.json();
      if (!rzpRes.ok) {
        return {
          status: 400,
          body: { error: rzpData?.error?.description || "Razorpay order creation failed." }
        };
      }
      return {
        status: 200,
        body: {
          configured: true,
          keyId,
          orderId: rzpData.id,
          amountPaise: rzpData.amount,
          currency: rzpData.currency
        }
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
  if (upperMethod === "GET" && pathname === "/api/export-schema-sql") {
    const auth = await verifyOwnerRequest(headers, env);
    if (!auth.authorized) return unauthorizedResponse();
    return { status: 200, body: { delegatedToNodeOrFallback: true } };
  }
  return { status: 404, body: { error: "API route not found." } };
}
__name(routeApiRequest, "routeApiRequest");

// functions/api/[[path]].ts
async function onRequest(context) {
  const { request, env } = context;
  const runtimeEnv = {
    ...env || {},
    CF_PAGES: "1"
  };
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  if (!headers["x-forwarded-proto"]) {
    headers["x-forwarded-proto"] = url.protocol.replace(":", "");
  }
  let parsedBody = void 0;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    try {
      const contentType = request.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        parsedBody = await request.json();
      }
    } catch {
      parsedBody = void 0;
    }
  }
  const result = await handleApiRequest({
    method,
    pathname: url.pathname,
    searchParams: url.searchParams,
    headers,
    body: parsedBody,
    env: runtimeEnv
  });
  await marketplaceDb.flushPendingSave();
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...result.headers || {}
    }
  });
}
__name(onRequest, "onRequest");

// worker/realtimeHub.ts
function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}
__name(jsonResponse, "jsonResponse");
var RealtimeHub = class {
  constructor(state) {
    this.state = state;
  }
  static {
    __name(this, "RealtimeHub");
  }
  async fetch(request) {
    const url = new URL(request.url);
    const upgrade = (request.headers.get("Upgrade") || "").toLowerCase();
    if (upgrade === "websocket") {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.state.acceptWebSocket(server);
      server.send(JSON.stringify({ type: "connection:ready", timestamp: Date.now() }));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname === "/publish" && request.method === "POST") {
      let message;
      try {
        message = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid realtime payload." }, 400);
      }
      this.broadcast(message);
      return jsonResponse({ delivered: this.state.getWebSockets().length });
    }
    if (url.pathname === "/stats") {
      return jsonResponse({
        channel: REALTIME_CHANNEL,
        clients: this.state.getWebSockets().length
      });
    }
    return jsonResponse({ error: "Realtime hub route not found." }, 404);
  }
  webSocketMessage(socket, message) {
    if (typeof message !== "string") return;
    try {
      const parsed = JSON.parse(message);
      if (parsed?.type === "ping") {
        socket.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
      }
    } catch {
    }
  }
  webSocketClose(socket) {
    try {
      socket.close();
    } catch {
    }
  }
  webSocketError(socket) {
    try {
      socket.close();
    } catch {
    }
  }
  broadcast(message) {
    const payload = JSON.stringify(message);
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(payload);
      } catch {
      }
    }
  }
};

// worker/index.ts
function getHubNamespace2(env) {
  const candidate = env.REALTIME_HUB;
  if (!candidate || typeof candidate !== "object") return null;
  const namespace = candidate;
  if (typeof namespace.idFromName !== "function" || typeof namespace.get !== "function") return null;
  return namespace;
}
__name(getHubNamespace2, "getHubNamespace");
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      const hub = getHubNamespace2(env);
      if (!hub) {
        return new Response("Realtime hub is not configured for this Worker.", { status: 503 });
      }
      const stub = hub.get(hub.idFromName(REALTIME_HUB_INSTANCE));
      return stub.fetch(request);
    }
    return onRequest({ request, env });
  }
};
export {
  RealtimeHub,
  index_default as default
};
//# sourceMappingURL=index.js.map
