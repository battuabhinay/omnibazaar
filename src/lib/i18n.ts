export type AppLanguage = "en" | "te";

export const LANGUAGE_STORAGE_KEY = "omnibazaar_lang";

export function loadSavedLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return raw === "te" ? "te" : "en";
  } catch {
    return "en";
  }
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

const EN = {
  // Navigation
  navStorefront: "Storefront",
  navCategories: "Categories",
  navShops: "Shops",
  navFavorites: "Favorites",
  navOrders: "My Orders",
  navSupport: "Support",
  navBasket: "Basket",
  navSignIn: "Sign In",
  navSignOut: "Sign Out",
  navSettings: "Settings",
  navPolicies: "Policies",
  navDeliveryPortal: "Delivery Partner Portal",
  navSupplierPortal: "Supplier Portal",
  navCustomerPortal: "Customer Portal",

  // Auth modal
  authWelcomeBack: "Welcome Back",
  authCreateAccount: "Create Account",
  authPartnerStore: "Partner Store",
  authDeliveryFleet: "Delivery Fleet",
  authTabSignIn: "Sign In",
  authTabStore: "Register Store",
  authTabFleet: "Join Fleet",
  authSelectLanguage: "Choose Your Language",
  authEmailSignIn: "Sign in with email",
  authNewCustomer: "New customer account",
  authContinueEmail: "Continue with Email",
  authContinueGoogle: "Continue with Google",
  authContinuePhone: "Continue with Phone & OTP",
  authSendOtp: "Send Verification OTP",
  authVerifySignIn: "Verify & Sign In",

  // Settings modal
  settingsTitle: "Settings",
  settingsSubtitle: "Language, customer care & account",
  settingsLanguage: "App Language",
  settingsLanguageHint: "Choose English or Telugu to show the website in your language.",
  settingsCustomerCare: "Customer Care & Support",
  settingsHelpline: "Helpline Number",
  settingsTollFree: "Toll-Free Number",
  settingsEmail: "Support Email",
  settingsAddress: "Office Address",
  settingsHours: "Support Hours",
  settingsAccount: "Account",

  // Storefront
  heroFlatDelivery: "Flat ₹20 Delivery · Verified Neighbourhood Stores",
  searchPlaceholder: "Search items or type a list (e.g. milk, tomatoes, eggs, rice) to find the best shop...",
  curatedDepartments: "Curated Departments",
  allEssentials: "All Essentials",
  viewAllDepartments: "View All Departments",
  trustedStores: "Trusted Stores in",
  featuredCollection: "Featured Collection",
  addBtn: "Add",
  outOfStock: "Out of Stock",
  ordersHistory: "Your Order History",
  noOrdersYet: "No orders placed yet",
  trackOrder: "Track Order",
  savedFavorites: "Your Saved Favorites",
  favoriteItems: "Favorite Items",
  favoriteShops: "Favorite Shops",
  supportHeading: "Omnibazaar 24/7 Customer Support & Grievance Desk",
  openSupportDesk: "Open Support & Grievance Ticket Desk",
};

const TE: Record<keyof typeof EN, string> = {
  // Navigation
  navStorefront: "స్టోర్‌ఫ్రంట్",
  navCategories: "వర్గాలు",
  navShops: "షాపులు",
  navFavorites: "ఇష్టమైనవి",
  navOrders: "నా ఆర్డర్లు",
  navSupport: "సహాయం",
  navBasket: "బాస్కెట్",
  navSignIn: "సైన్ ఇన్",
  navSignOut: "సైన్ అవుట్",
  navSettings: "సెట్టింగ్స్",
  navPolicies: "నియమాలు",
  navDeliveryPortal: "డెలివరీ పార్టనర్ పోర్టల్",
  navSupplierPortal: "దుకాణదారు పోర్టల్",
  navCustomerPortal: "కస్టమర్ పోర్టల్",

  // Auth modal
  authWelcomeBack: "స్వాగతం",
  authCreateAccount: "ఖాతా సృష్టించండి",
  authPartnerStore: "భాగస్వామి దుకాణం",
  authDeliveryFleet: "డెలివరీ టీమ్",
  authTabSignIn: "సైన్ ఇన్",
  authTabStore: "షాప్ నమోదు",
  authTabFleet: "రైడర్ చేరండి",
  authSelectLanguage: "మీ భాషను ఎంచుకోండి",
  authEmailSignIn: "ఈమెయిల్‌తో సైన్ ఇన్",
  authNewCustomer: "కొత్త కస్టమర్ ఖాతా",
  authContinueEmail: "ఈమెయిల్‌తో కొనసాగండి",
  authContinueGoogle: "Google తో కొనసాగండి",
  authContinuePhone: "ఫోన్ నంబర్ & OTP తో కొనసాగండి",
  authSendOtp: "OTP పంపండి",
  authVerifySignIn: "ధృవీకరించి సైన్ ఇన్ చేయండి",

  // Settings modal
  settingsTitle: "సెట్టింగ్స్",
  settingsSubtitle: "భాష, కస్టమర్ కేర్ & ఖాతా",
  settingsLanguage: "యాప్ భాష",
  settingsLanguageHint: "వెబ్‌సైట్‌ను మీకు నచ్చిన భాషలో చూడటానికి ఇంగ్లీష్ లేదా తెలుగు ఎంచుకోండి.",
  settingsCustomerCare: "కస్టమర్ కేర్ & సహాయం",
  settingsHelpline: "హెల్ప్‌లైన్ నంబర్",
  settingsTollFree: "టోల్-ఫ్రీ నంబర్",
  settingsEmail: "సపోర్ట్ ఈమెయిల్",
  settingsAddress: "ఆఫీసు చిరునామా",
  settingsHours: "సహాయ సమయాలు",
  settingsAccount: "ఖాతా",

  // Storefront
  heroFlatDelivery: "ఫ్లాట్ ₹20 డెలివరీ · ధృవీకరించబడిన స్థానిక షాపులు",
  searchPlaceholder: "వస్తువులను వెతకండి (ఉదా: పాలు, టమాటాలు, గుడ్లు, బియ్యం)...",
  curatedDepartments: "ప్రధాన విభాగాలు",
  allEssentials: "అన్ని అవసరాలు",
  viewAllDepartments: "అన్ని విభాగాలు చూడండి",
  trustedStores: "నమ్మకమైన షాపులు:",
  featuredCollection: "ప్రత్యేక వస్తువులు",
  addBtn: "చేర్చు",
  outOfStock: "స్టాక్ లేదు",
  ordersHistory: "మీ ఆర్డర్ల చరిత్ర",
  noOrdersYet: "ఇంకా ఆర్డర్లు లేవు",
  trackOrder: "ఆర్డర్ ట్రాక్ చేయండి",
  savedFavorites: "మీరు సేవ్ చేసినవి",
  favoriteItems: "ఇష్టమైన వస్తువులు",
  favoriteShops: "ఇష్టమైన షాపులు",
  supportHeading: "Omnibazaar 24/7 కస్టమర్ సపోర్ట్ & ఫిర్యాదుల కేంద్రం",
  openSupportDesk: "సపోర్ట్ టికెట్ తెరవండి",
};

export type TranslationKey = keyof typeof EN;

export function t(lang: AppLanguage, key: TranslationKey): string {
  return lang === "te" ? TE[key] : EN[key];
}
