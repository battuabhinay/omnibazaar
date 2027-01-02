import React, { useState, useEffect, useRef } from "react";
import { Navbar } from "./components/Navbar";
import { LocationBar } from "./components/LocationBar";
import { CustomerPortal } from "./components/CustomerPortal";
import { SupplierPortal } from "./components/SupplierPortal";
import { RiderPortal } from "./components/RiderPortal";
import { AdminPortal } from "./components/AdminPortal";
import { ProductDetailModal } from "./components/ProductDetailModal";
import { CartDrawer } from "./components/CartDrawer";
import { CheckoutAddressModal } from "./components/CheckoutAddressModal";
import { AiAssistant } from "./components/AiAssistant";
import { RazorpayModal } from "./components/RazorpayModal";
import { OrderTrackingModal } from "./components/OrderTrackingModal";
import { LegalModal } from "./components/LegalModal";
import { ComplaintsModal } from "./components/ComplaintsModal";
import { AuthOnboardingModal } from "./components/AuthOnboardingModal";
import { OwnerLoginView } from "./components/OwnerLoginView";
import { loadSavedLanguage, saveLanguage, type AppLanguage } from "./lib/i18n";
import { useRealtime } from "./lib/useRealtime";
import { INITIAL_STOREFRONT_CONFIG } from "./data/marketplaceCatalog";
import * as api from "./lib/api";
import type {
  User,
  UserRole,
  Category,
  Product,
  SupplierProfile,
  CustomerAddress,
  CartItem,
  Order,
  SupplierPenalty,
  CustomerComplaint,
  DeliveryPartner,
  RiderEarning,
  ServiceArea,
  StorefrontConfig,
} from "./types/marketplace";

const DEFAULT_GUEST_ADDRESS: CustomerAddress = {
  id: "",
  userId: "",
  label: "Other",
  recipientName: "",
  phone: "",
  addressLine1: "Hyderabad",
  city: "Hyderabad",
  state: "Telangana",
  pinCode: "500081",
  lat: 17.4475,
  lng: 78.3912,
  isDefault: false,
};

const LEGACY_GLOBAL_STORAGE_KEYS = [
  "swiftbazaar_cart",
  "flashbazaar_fav_products",
  "flashbazaar_fav_suppliers",
];

function getCartStorageKey(userId: string): string {
  return `omnibazaar_cart_${userId}`;
}

function clearLegacyGlobalStorage(): void {
  try {
    for (const key of LEGACY_GLOBAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function loadUserCart(userId: string | null): CartItem[] {
  if (!userId) return [];
  try {
    const saved = localStorage.getItem(getCartStorageKey(userId));
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserCart(userId: string | null, items: CartItem[]): void {
  if (!userId) return;
  try {
    localStorage.setItem(getCartStorageKey(userId), JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export const App: React.FC = () => {
  // SPA Pathname routing (isolates private /pulamma)
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || "/");
  const isOwnerRoute = pathname === "/pulamma" || pathname.startsWith("/pulamma/");

  // Role & Tab state (public storefront only allows customer / supplier / delivery)
  const [currentRole, setCurrentRole] = useState<Exclude<UserRole, "admin">>("customer");
  const [activeTab, setActiveTab] = useState<string>("home");

  // Core entities
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Array<SupplierProfile & { distanceKm?: number; estimatedDeliveryMins?: number; isDeliverable?: boolean }>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [currentAddress, setCurrentAddress] = useState<CustomerAddress>(DEFAULT_GUEST_ADDRESS);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [locationAvailability, setLocationAvailability] = useState<api.LocationAvailability | null>(null);

  // Cart (never loaded from unkeyed global storage; keyed by signed-in userId)
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Supplier & Rider state
  const [supplierProfile, setSupplierProfile] = useState<SupplierProfile | null>(null);
  const [riderProfile, setRiderProfile] = useState<DeliveryPartner | null>(null);
  const [riderActiveOrder, setRiderActiveOrder] = useState<Order | null>(null);
  const [riderEarnings, setRiderEarnings] = useState<RiderEarning[]>([]);
  const [riderPendingBalance, setRiderPendingBalance] = useState<number>(0);
  const [riderTotalDeliveries, setRiderTotalDeliveries] = useState<number>(0);
  const [penalties, setPenalties] = useState<SupplierPenalty[]>([]);
  const [complaints, setComplaints] = useState<CustomerComplaint[]>([]);
  const [storefront, setStorefront] = useState<StorefrontConfig>(INITIAL_STOREFRONT_CONFIG);
  const [adminSnapshot, setAdminSnapshot] = useState<api.AdminTablesSnapshot | null>(null);

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState<Order | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutAddressOpen, setCheckoutAddressOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{ number: string } | null>(null);
  const [razorpayOpen, setRazorpayOpen] = useState(false);
  const [activeCheckoutSupplierId, setActiveCheckoutSupplierId] = useState<string | null>(null);
  const [activeCheckoutCombined, setActiveCheckoutCombined] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [complaintsOpen, setComplaintsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() => loadSavedLanguage());
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const handleChangeLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    saveLanguage(lang);
    document.documentElement.lang = lang;
  };
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem("flashbazaar_terms_accepted") === "true";
    } catch {
      return false;
    }
  });
  const [pendingAuth, setPendingAuth] = useState<
    | {
        kind: "user";
        user: User;
        role: UserRole;
        profiles?: { supplierProfile?: SupplierProfile | null; riderProfile?: DeliveryPartner | null };
      }
    | { kind: "supplier"; supplier: SupplierProfile }
    | { kind: "rider"; rider: DeliveryPartner }
    | null
  >(null);
  const [ownerVerified, setOwnerVerified] = useState(false);
  const [ownerChecking, setOwnerChecking] = useState<boolean>(() =>
    (window.location.pathname || "/").startsWith("/pulamma")
  );
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [favoriteProductIds, setFavoriteProductIds] = useState<string[]>([]);
  const [favoriteSupplierIds, setFavoriteSupplierIds] = useState<string[]>([]);
  const hasCheckedSessionRef = useRef(false);
  const activeUserIdRef = useRef<string | null>(null);
  const loadRequestIdRef = useRef(0);
  const hydratedCartUserIdRef = useRef<string | null>(null);

  const clearUserPrivateState = () => {
    loadRequestIdRef.current += 1;
    activeUserIdRef.current = null;
    hydratedCartUserIdRef.current = null;
    clearLegacyGlobalStorage();
    setCartItems([]);
    setFavoriteProductIds([]);
    setFavoriteSupplierIds([]);
    setAddresses([]);
    setCurrentAddress(DEFAULT_GUEST_ADDRESS);
    setOrders([]);
    setPenalties([]);
    setComplaints([]);
    setSupplierProfile(null);
    setRiderProfile(null);
    setRiderActiveOrder(null);
    setRiderEarnings([]);
    setRiderPendingBalance(0);
    setRiderTotalDeliveries(0);
    setSelectedOrderForTracking(null);
    setPlacedOrder(null);
    setCartOpen(false);
    setCheckoutAddressOpen(false);
    setRazorpayOpen(false);
    setActiveCheckoutCombined(false);
    setActiveCheckoutSupplierId(null);
  };

  // Strict Role-Based Portal Isolation
  const accountRole: Exclude<UserRole, "admin"> = !currentUser
    ? "customer"
    : currentUser.role === "supplier"
    ? "supplier"
    : currentUser.role === "delivery"
    ? "delivery"
    : "customer";
  const canSwitchPortals = Boolean(currentUser && accountRole === "supplier");
  const effectiveRole: Exclude<UserRole, "admin"> = canSwitchPortals ? currentRole : accountRole;

  const redirectToHome = (toastMessage?: string) => {
    if (window.location.pathname !== "/") {
      window.history.replaceState({}, "", "/");
    }
    setPathname("/");
    setCurrentRole("customer");
    setOwnerVerified(false);
    setOwnerChecking(false);
    if (toastMessage) {
      setLiveToast(toastMessage);
      setTimeout(() => setLiveToast(null), 5000);
    }
  };

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || "/");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!isOwnerRoute) {
      setOwnerChecking(false);
      return;
    }

    let cancelled = false;
    setOwnerChecking(true);

    const checkOwnerSession = async () => {
      try {
        const check = await api.verifyOwnerAdminSession();
        if (cancelled) return;
        if (check.authorized) {
          setOwnerVerified(true);
          setOwnerChecking(false);
          const fullTables = await api.fetchAdminTables();
          if (!cancelled) setAdminSnapshot(fullTables);
        } else {
          setOwnerVerified(false);
          setOwnerChecking(false);
        }
      } catch {
        if (!cancelled) {
          setOwnerVerified(false);
          setOwnerChecking(false);
        }
      }
    };

    void checkOwnerSession();

    return () => {
      cancelled = true;
    };
  }, [isOwnerRoute]);

  // Restore persistent session cookie on public storefront mount
  useEffect(() => {
    if (isOwnerRoute || hasCheckedSessionRef.current) return;
    hasCheckedSessionRef.current = true;
    clearLegacyGlobalStorage();
    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const authError = params.get("authError");
    if (authError) {
      setLiveToast(authError);
      setAuthModalOpen(true);
      params.delete("authError");
      const cleanQuery = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${window.location.hash}`
      );
      setTimeout(() => setLiveToast(null), 6000);
    }

    const restoreSession = async () => {
      try {
        const me = await api.fetchMe();
        if (cancelled) return;
        if (me.authenticated && me.user) {
          const resolvedRole: Exclude<UserRole, "admin"> = me.supplierProfile
            ? "supplier"
            : me.riderProfile
            ? "delivery"
            : "customer";
          setCurrentUser({ ...me.user, role: resolvedRole });
          if (me.supplierProfile) {
            setSupplierProfile(me.supplierProfile);
            setCurrentRole("supplier");
          } else if (me.riderProfile) {
            setRiderProfile(me.riderProfile);
            setCurrentRole("delivery");
          } else {
            setCurrentRole("customer");
          }
        } else {
          // Session expired or signed out — make sure no previous user data stays visible
          clearUserPrivateState();
          setCurrentUser(null);
        }
      } catch {
        // Ignore silent session restore failure
      }
    };

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, [isOwnerRoute]);

  // Real-Time WebSockets Listener
  const { isConnected: isRealtimeConnected } = useRealtime({
    onOrderCreated: (newOrder) => {
      setOrders((prev) => {
        if (prev.some((o) => o.id === newOrder.id)) return prev;
        return [newOrder, ...prev];
      });
      setLiveToast(`⚡ Order #${newOrder.orderNumber} placed for ${newOrder.supplierName} (₹${newOrder.totalAmount})`);
      setTimeout(() => setLiveToast(null), 5000);
    },
    onOrderUpdated: (updatedOrder) => {
      setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
      setSelectedOrderForTracking((prev) => (prev?.id === updatedOrder.id ? updatedOrder : prev));
      setRiderActiveOrder((prev) => {
        if (prev?.id === updatedOrder.id) {
          if (updatedOrder.status === "Delivered" || updatedOrder.status === "Cancelled" || updatedOrder.status === "Supplier Rejected") {
            return null;
          }
          return updatedOrder;
        }
        return prev;
      });
      setLiveToast(`⚡ Order #${updatedOrder.orderNumber} updated: ${updatedOrder.status}`);
      setTimeout(() => setLiveToast(null), 4000);
    },
    onStockUpdated: ({ productId, availableStock, isActive }) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, availableStock, isActive } : p))
      );
    },
    onStoreStatus: ({ supplierId, isOpen }) => {
      setSuppliers((prev) =>
        prev.map((s) => (s.id === supplierId ? { ...s, isOpen } : s))
      );
      setSupplierProfile((prev) => (prev?.id === supplierId ? { ...prev, isOpen } : prev));
    },
    onPenaltyCreated: (penalty) => {
      setPenalties((prev) => {
        if (prev.some((p) => p.id === penalty.id)) return prev;
        return [penalty, ...prev];
      });
    },
    onPenaltyUpdated: (penalty) => {
      setPenalties((prev) => prev.map((p) => (p.id === penalty.id ? penalty : p)));
    },
    onComplaintUpdated: (complaint) => {
      setComplaints((prev) => {
        const idx = prev.findIndex((c) => c.id === complaint.id);
        if (idx >= 0) {
          const upd = [...prev];
          upd[idx] = complaint;
          return upd;
        }
        return [complaint, ...prev];
      });
    },
    onStorefrontUpdated: (nextStorefront) => {
      setStorefront(nextStorefront);
    },
    onCatalogUpdated: () => {
      void reloadData();
    },
    onPollSync: () => {
      void reloadData();
    },
  });

  // Switch active user bucket immediately on account change / sign-out
  useEffect(() => {
    const uid = currentUser?.id || null;
    if (activeUserIdRef.current !== uid) {
      loadRequestIdRef.current += 1;
      activeUserIdRef.current = uid;
      clearLegacyGlobalStorage();
      setFavoriteProductIds([]);
      setFavoriteSupplierIds([]);
      setAddresses([]);
      setCurrentAddress(DEFAULT_GUEST_ADDRESS);
      setOrders([]);
      setPenalties([]);
      setComplaints([]);
      setRiderActiveOrder(null);
      setRiderEarnings([]);
      setRiderPendingBalance(0);
      setRiderTotalDeliveries(0);
      setSelectedOrderForTracking(null);
      setPlacedOrder(null);
      // Load basket strictly for this user ID (empty when signed out)
      const nextCart = loadUserCart(uid);
      hydratedCartUserIdRef.current = uid;
      setCartItems(nextCart);
    }
  }, [currentUser?.id]);

  // Persist cart to localStorage keyed ONLY by signed-in userId
  useEffect(() => {
    const uid = currentUser?.id || null;
    if (!uid || hydratedCartUserIdRef.current !== uid) return;
    saveUserCart(uid, cartItems);
  }, [cartItems, currentUser?.id]);

  // Initial Data Load (ignores late responses from a previous user)
  const reloadData = async () => {
    const reqId = ++loadRequestIdRef.current;
    const reqUserId = currentUser?.id || null;
    try {
      const [sf, cats, prods, supps, areas, availability] = await Promise.all([
        api.fetchStorefront(),
        api.fetchCategories(),
        api.fetchProducts(),
        api.fetchSuppliersNearby(currentAddress.lat, currentAddress.lng),
        api.fetchServiceAreas(),
        api.fetchLocationAvailability(currentAddress.lat, currentAddress.lng, currentAddress.pinCode),
      ]);

      if (reqId !== loadRequestIdRef.current || reqUserId !== activeUserIdRef.current) return;

      if (sf && Array.isArray(sf.heroSlides)) {
        setStorefront(sf);
      }
      setCategories(cats);
      setProducts(prods);
      setSuppliers(supps);
      setServiceAreas(areas);
      if (availability && typeof availability.serviceable === "boolean") {
        setLocationAvailability(availability);
      }

      if (reqUserId) {
        const [addrs, ords, pens, comps, favs] = await Promise.all([
          api.fetchAddresses(reqUserId),
          api.fetchOrders(),
          api.fetchSupplierPenalties(),
          api.fetchComplaints(),
          api.fetchCustomerFavorites(reqUserId),
        ]);

        if (reqId !== loadRequestIdRef.current || reqUserId !== activeUserIdRef.current) return;

        // If server rejected user-scoped endpoints (session expired), clear private state
        if (!Array.isArray(addrs) && !Array.isArray(ords)) {
          clearUserPrivateState();
          setCurrentUser(null);
          return;
        }

        // Replace (never merge) favorites for the active user only
        setFavoriteProductIds(Array.isArray(favs?.productIds) ? favs.productIds : []);
        setFavoriteSupplierIds(Array.isArray(favs?.supplierIds) ? favs.supplierIds : []);

        if (Array.isArray(addrs) && addrs.length > 0) {
          setAddresses(addrs);
          const def = addrs.find((a) => a.isDefault) || addrs[0];
          setCurrentAddress(def);
        } else {
          setAddresses([]);
          setCurrentAddress(DEFAULT_GUEST_ADDRESS);
        }
        setOrders(Array.isArray(ords) ? ords : []);
        setPenalties(Array.isArray(pens) ? pens : []);
        setComplaints(Array.isArray(comps) ? comps : []);
      } else {
        setFavoriteProductIds([]);
        setFavoriteSupplierIds([]);
        setAddresses([]);
        setCurrentAddress(DEFAULT_GUEST_ADDRESS);
        setOrders([]);
        setPenalties([]);
        setComplaints([]);
      }

      if (ownerVerified) {
        try {
          const fullTables = await api.fetchAdminTables();
          if (reqId !== loadRequestIdRef.current) return;
          setAdminSnapshot(fullTables);
        } catch {
          await api.logoutOwnerSession().catch(() => {});
          redirectToHome("Access Denied. You are not authorized.");
        }
      }

      // Preserve active supplier if signed in as supplier, otherwise default to first shop
      if (supps && supps.length > 0 && reqUserId) {
        setSupplierProfile((prev) =>
          prev ? supps.find((s) => s.id === prev.id) || supps[0] : supps[0]
        );
      }

      // Load Rider Data only when a rider is signed in (rider endpoints require auth)
      if (reqUserId && riderProfile?.id) {
        const riderJob = await api.fetchRiderActiveJob(riderProfile.id);
        if (reqId !== loadRequestIdRef.current || reqUserId !== activeUserIdRef.current) return;
        if (riderJob?.rider) {
          setRiderProfile(riderJob.rider);
          setRiderActiveOrder(riderJob.activeOrder);
          setRiderTotalDeliveries(riderJob.rider.totalDeliveries);
          setRiderPendingBalance(riderJob.rider.pendingBalance);
        }

        const rEarnings = await api.fetchRiderEarnings(riderProfile.id);
        if (reqId !== loadRequestIdRef.current || reqUserId !== activeUserIdRef.current) return;
        if (rEarnings?.earnings) {
          setRiderEarnings(rEarnings.earnings);
        }
      }
    } catch (err) {
      console.error("Error loading marketplace data:", err);
    }
  };

  useEffect(() => {
    reloadData();
  }, [currentAddress.lat, currentAddress.lng, ownerVerified, currentUser?.id]);

  // Switch Role handler (enforces strict portal isolation)
  const handleRoleChange = async (role: Exclude<UserRole, "admin">) => {
    if (!canSwitchPortals && role !== accountRole) {
      setLiveToast("You do not have permission to switch to that portal.");
      setTimeout(() => setLiveToast(null), 3500);
      return;
    }
    setCurrentRole(role);
    await api.switchUserRole(role);
    reloadData();
  };

  // Sign Out handler (clears persistent HttpOnly session cookie and all user-scoped state)
  const handleSignOut = async () => {
    await api.logoutSession().catch(() => {});
    clearUserPrivateState();
    setCurrentUser(null);
    setPendingAuth(null);
    setCurrentRole("customer");
    setActiveTab("home");
    setLiveToast("Signed out successfully.");
    setTimeout(() => setLiveToast(null), 3500);
  };

  // Require sign-in before any interactive customer action
  const requireSignIn = (actionLabel = "continue"): boolean => {
    if (currentUser) return true;
    setAuthModalOpen(true);
    setLiveToast(`Please sign in to ${actionLabel}.`);
    setTimeout(() => setLiveToast(null), 4000);
    return false;
  };

  // Cart operations
  const handleAddToCart = (product: Product) => {
    if (!requireSignIn("add items to your basket")) return;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          id: `ci-${Date.now()}`,
          productId: product.id,
          supplierId: product.supplierId,
          quantity: 1,
          product,
        },
      ];
    });
  };

  // Used by Omni Bazaar AI: adds several packs at once and never exceeds stock.
  const handleAssistantAdd = (product: Product, quantity: number): boolean => {
    if (!requireSignIn("add items to your basket")) return false;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      const next = Math.min((existing?.quantity || 0) + quantity, product.availableStock);
      return existing
        ? prev.map((i) => (i.productId === product.id ? { ...i, quantity: next } : i))
        : [...prev, { id: `ci-${Date.now()}-${product.id}`, productId: product.id, supplierId: product.supplierId, quantity: next, product }];
    });
    return true;
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (!requireSignIn("update your basket")) return;
    if (quantity <= 0) {
      handleRemoveItem(productId);
      return;
    }
    setCartItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity } : i))
    );
  };

  const handleRemoveItem = (productId: string) => {
    if (!requireSignIn("update your basket")) return;
    setCartItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleFavoriteProduct = async (productId: string) => {
    if (!requireSignIn("save favorite items")) return;
    const activeCustId = currentUser!.id;
    setFavoriteProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    try {
      const updated = await api.toggleCustomerFavorite(activeCustId, "product", productId);
      if (activeUserIdRef.current !== activeCustId) return;
      if (Array.isArray(updated?.productIds)) {
        setFavoriteProductIds(updated.productIds);
      }
    } catch {
      // keep optimistic local state
    }
  };

  const handleToggleFavoriteSupplier = async (supplierId: string) => {
    if (!requireSignIn("save favorite shops")) return;
    const activeCustId = currentUser!.id;
    setFavoriteSupplierIds((prev) =>
      prev.includes(supplierId) ? prev.filter((id) => id !== supplierId) : [...prev, supplierId]
    );
    try {
      const updated = await api.toggleCustomerFavorite(activeCustId, "supplier", supplierId);
      if (activeUserIdRef.current !== activeCustId) return;
      if (Array.isArray(updated?.supplierIds)) {
        setFavoriteSupplierIds(updated.supplierIds);
      }
    } catch {
      // keep optimistic local state
    }
  };

  const handleApplyBestShopOrder = (supplierId: string, matchedProducts: Product[]) => {
    if (!requireSignIn("add items to your basket")) return;
    if (matchedProducts.length === 0) return;
    const involvedSupplierIds = new Set(matchedProducts.map((p) => p.supplierId));
    involvedSupplierIds.add(supplierId);
    setCartItems((prev) => {
      const next = [...prev.filter((c) => !involvedSupplierIds.has(c.supplierId))];
      for (const prod of matchedProducts) {
        const existing = prev.find((c) => c.productId === prod.id);
        next.push({
          id: existing?.id || `ci-${Date.now()}-${prod.id}`,
          productId: prod.id,
          supplierId: prod.supplierId,
          quantity: existing?.quantity || 1,
          product: prod,
        });
      }
      return next;
    });
    const shopName = suppliers.find((s) => s.id === supplierId)?.shopName || "Best Store";
    const extraCount = involvedSupplierIds.size - 1;
    setCartOpen(true);
    setLiveToast(
      extraCount > 0
        ? `Loaded ${matchedProducts.length} items routed to ${shopName} (+${extraCount} partner pickup ${extraCount === 1 ? "store" : "stores"}).`
        : `Loaded ${matchedProducts.length} items from ${shopName} at the best matched rate.`
    );
    setTimeout(() => setLiveToast(null), 5000);
  };

  // Checkout Initiation — ask customer for address details or current location first
  const handleProceedToPayment = (supplierId: string, combined = false) => {
    if (!requireSignIn("proceed to checkout")) return;
    setActiveCheckoutSupplierId(supplierId);
    setActiveCheckoutCombined(Boolean(combined));
    setCartOpen(false);
    setCheckoutAddressOpen(true);
  };

  // Calculate order details for Razorpay Modal
  const checkoutItems = activeCheckoutCombined
    ? cartItems
    : activeCheckoutSupplierId
    ? cartItems.filter((i) => i.supplierId === activeCheckoutSupplierId)
    : cartItems;

  const checkoutSubtotal = checkoutItems.reduce(
    (sum, i) => sum + i.product.price * i.quantity,
    0
  );
  const checkoutTotal = checkoutSubtotal + 20; // + ₹20 Delivery Charge
  const checkoutSupplier = suppliers.find((s) => s.id === activeCheckoutSupplierId);
  const checkoutStoreCount = new Set(checkoutItems.map((i) => i.supplierId)).size;

  // Complete Payment and Create Order
  const handlePaymentSuccess = async (paymentDetails: {
    paymentId: string;
    orderId?: string;
    signature?: string;
    method: "upi" | "card" | "netbanking";
  }) => {
    if (!activeCheckoutSupplierId) return;

    try {
      const res = await api.checkoutPrepaidOrder({
        userId: currentUser?.id || "usr-cust-1",
        customerName: currentUser?.fullName || currentAddress.recipientName,
        customerPhone: currentUser?.phone || currentAddress.phone,
        supplierId: activeCheckoutSupplierId,
        deliveryAddress: currentAddress,
        items: checkoutItems.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
        paymentMethod: paymentDetails.method,
        razorpayPaymentId: paymentDetails.paymentId,
        razorpayOrderId: paymentDetails.orderId,
        razorpaySignature: paymentDetails.signature,
      });

      if (res.success && res.order) {
        // Clear ordered items from cart
        setCartItems((prev) =>
          activeCheckoutCombined ? [] : prev.filter((i) => i.supplierId !== activeCheckoutSupplierId)
        );
        setRazorpayOpen(false);
        setActiveCheckoutSupplierId(null);
        setActiveCheckoutCombined(false);

        // Open live order tracking radar immediately!
        setSelectedOrderForTracking(res.order);
        setPlacedOrder({ number: res.order.orderNumber });
        reloadData();
      } else {
        setLiveToast(res.error || "Order creation failed.");
        setTimeout(() => setLiveToast(null), 4000);
        setRazorpayOpen(false);
        setActiveCheckoutCombined(false);
      }
    } catch (e) {
      console.error(e);
      setRazorpayOpen(false);
      setActiveCheckoutCombined(false);
    }
  };

  // Supplier Actions
  const handleSupplierOrderAction = async (orderId: string, action: string, reason?: string) => {
    const res = await api.supplierOrderAction(orderId, action, reason);
    if (res.success) {
      reloadData();
      if (selectedOrderForTracking && selectedOrderForTracking.id === orderId && res.order) {
        setSelectedOrderForTracking(res.order);
      }
    } else {
      setLiveToast(res.error || "Action failed.");
      setTimeout(() => setLiveToast(null), 4000);
    }
  };

  // Rider Actions
  const handleRiderOrderAction = async (
    orderId: string,
    action: string,
    otpInput?: string,
    stopId?: string
  ) => {
    const res = await api.riderOrderAction(orderId, action, otpInput, stopId);
    if (res.success) {
      reloadData();
      if (selectedOrderForTracking && selectedOrderForTracking.id === orderId && res.order) {
        setSelectedOrderForTracking(res.order);
      }
    } else {
      setLiveToast(res.error || "Action failed.");
      setTimeout(() => setLiveToast(null), 4000);
    }
  };

  // Private /pulamma rendering (completely isolated from public storefront)
  if (isOwnerRoute) {
    if (ownerChecking) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300 text-xs font-medium">
          Verifying authorization...
        </div>
      );
    }

    if (!ownerVerified) {
      return (
        <OwnerLoginView
          onAuthorized={async () => {
            setOwnerVerified(true);
            try {
              const fullTables = await api.fetchAdminTables();
              setAdminSnapshot(fullTables);
            } catch {
              await api.logoutOwnerSession().catch(() => {});
              redirectToHome("Access Denied. You are not authorized.");
            }
          }}
          onRedirectHome={redirectToHome}
        />
      );
    }

    const fallbackSnapshot: api.AdminTablesSnapshot = adminSnapshot || {
      metrics: {
        totalCustomers: 0,
        totalSuppliers: suppliers.length,
        totalRiders: 0,
        totalOrders: orders.length,
        activeOrders: 0,
        completedOrders: 0,
        cancelledOrders: 0,
        totalGmv: 0,
        platformDeliveryRevenue: 0,
        riderEarningsTotal: 0,
        penaltiesCollected: 0,
        totalRefunds: 0,
      },
      storefront,
      categories,
      products,
      suppliers,
      riders: riderProfile ? [riderProfile] : [],
      orders,
      users: [],
      penalties,
      complaints,
      serviceAreas,
      riderEarnings,
    };

    return (
      <AdminPortal
        snapshot={fallbackSnapshot}
        onRefresh={reloadData}
        onExportSchema={async () => {
          try {
            const blob = await api.exportSchemaSql();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "omnibazaar-d1-schema.sql";
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
          } catch {
            await api.logoutOwnerSession().catch(() => {});
            redirectToHome("Access Denied. You are not authorized.");
          }
        }}
        onSignOut={async () => {
          await api.logoutOwnerSession().catch(() => {});
          redirectToHome();
        }}
        onAuthFailure={async () => {
          await api.logoutOwnerSession().catch(() => {});
          redirectToHome("Access Denied. You are not authorized.");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111A2E] font-sans flex flex-col">
      {/* Top Navbar */}
      <Navbar
        currentRole={effectiveRole}
        canSwitchPortals={canSwitchPortals}
        onRoleChange={handleRoleChange}
        cartItems={cartItems}
        onOpenCart={() => {
          if (!requireSignIn("view your basket")) return;
          setCartOpen(true);
        }}
        activeTab={activeTab}
        onTabChange={(tab) => {
          if ((tab === "orders" || tab === "favorites") && !requireSignIn(`view your ${tab}`)) {
            return;
          }
          setActiveTab(tab);
        }}
        onOpenLegal={() => setLegalOpen(true)}
        onOpenComplaints={() => {
          if (!requireSignIn("contact support")) return;
          setComplaintsOpen(true);
        }}
        isRealtimeConnected={isRealtimeConnected}
        currentUser={currentUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        language={language}
      />

      {/* Notification Banner */}
      {liveToast && (
        <div className="bg-[#14284B] text-[#F6F7F9] px-4 py-2 text-xs font-medium border-b border-[#D4560F]/40">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
            <span>{liveToast}</span>
            <button
              onClick={() => setLiveToast(null)}
              className="text-[#FF8A3D] hover:text-white text-xs cursor-pointer ml-3 font-mono"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Location Bar (Shown on Customer View) */}
      {effectiveRole === "customer" && (
        <>
          <LocationBar
            currentAddress={currentAddress}
            savedAddresses={addresses}
            serviceAreas={serviceAreas}
            onSelectAddress={(addr) => setCurrentAddress(addr)}
            onAddNewAddress={async (newAddr) => {
              if (!requireSignIn("save a delivery address")) return;
              const saved = await api.createAddress(newAddr);
              setCurrentAddress(saved);
              reloadData();
            }}
          />
          {currentUser && locationAvailability && !locationAvailability.serviceable && (
            <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
              {locationAvailability.message}
            </div>
          )}
        </>
      )}

      {/* Main Portals Based on Enforced Role */}
      <main className="flex-1">
        {effectiveRole === "customer" && (
          <CustomerPortal
            storefront={storefront}
            categories={categories}
            products={products}
            suppliers={suppliers}
            currentAddress={currentAddress}
            cartItems={cartItems}
            orders={orders}
            favoriteProductIds={favoriteProductIds}
            favoriteSupplierIds={favoriteSupplierIds}
            onToggleFavoriteProduct={handleToggleFavoriteProduct}
            onToggleFavoriteSupplier={handleToggleFavoriteSupplier}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onApplyBestShopOrder={handleApplyBestShopOrder}
            onViewProductDetails={(prod) => {
              if (!requireSignIn("view product details")) return;
              setSelectedProduct(prod);
            }}
            onTrackOrder={(ord) => {
              if (!requireSignIn("track your order")) return;
              setSelectedOrderForTracking(ord);
            }}
            activeViewTab={activeTab}
            onNavigateTab={(tab) => {
              if ((tab === "orders" || tab === "favorites") && !requireSignIn(`view your ${tab}`)) {
                return;
              }
              setActiveTab(tab);
            }}
            onOpenComplaints={() => {
              if (!requireSignIn("contact support")) return;
              setComplaintsOpen(true);
            }}
            language={language}
          />
        )}

        {effectiveRole === "supplier" && supplierProfile && (() => {
          const ownedList = suppliers.filter((s) => s.userId === supplierProfile.userId);
          const ownedShops = ownedList.some((s) => s.id === supplierProfile.id)
            ? ownedList
            : [supplierProfile, ...ownedList];
          return (
            <SupplierPortal
              supplier={supplierProfile}
              ownedShops={ownedShops}
              allProducts={products}
              allOrders={orders}
              products={products.filter((p) => p.supplierId === supplierProfile.id)}
              orders={orders.filter((o) => o.supplierId === supplierProfile.id)}
              penalties={penalties.filter((p) => p.supplierId === supplierProfile.id)}
              categories={categories}
              onSelectShop={(shopId) => {
                const chosen = ownedShops.find((s) => s.id === shopId);
                if (chosen) {
                  setSupplierProfile(chosen);
                  setLiveToast(`Switched active shop to "${chosen.shopName}"`);
                  setTimeout(() => setLiveToast(null), 3500);
                }
              }}
              onAddNewShop={async (shopData) => {
                const res = await api.createSupplierShop(shopData);
                if (res.success && res.supplier) {
                  setSupplierProfile(res.supplier);
                  await reloadData();
                  setLiveToast(`New shop "${res.supplier.shopName}" added and ready!`);
                  setTimeout(() => setLiveToast(null), 4000);
                }
                return res;
              }}
              onDeleteShop={async (shopId) => {
                const res = await api.deleteSupplierShop(shopId, supplierProfile.userId);
                if (res.success) {
                  const remaining = ownedShops.filter((s) => s.id !== shopId);
                  if (supplierProfile.id === shopId && remaining[0]) {
                    setSupplierProfile(remaining[0]);
                  }
                  await reloadData();
                  setLiveToast(`Shop "${res.removedName || "store"}" removed.`);
                  setTimeout(() => setLiveToast(null), 4000);
                }
                return res;
              }}
              onToggleStoreStatus={async (isOpen) => {
                const updated = await api.toggleSupplierStore(supplierProfile.id, isOpen);
                setSupplierProfile(updated);
                reloadData();
              }}
              onOrderAction={handleSupplierOrderAction}
              onSaveProduct={async (prod) => {
                await api.saveSupplierProduct(prod);
                await reloadData();
                setLiveToast(prod.id ? `Updated "${prod.name}"` : `Added "${prod.name}" to your catalog`);
                setTimeout(() => setLiveToast(null), 3500);
              }}
              onToggleStock={async (id, isActive, availableStock) => {
                await api.toggleProductStock(id, isActive, availableStock);
                reloadData();
              }}
              onDeleteProduct={async (id) => {
                await fetch(`/api/supplier/products/${id}`, { method: "DELETE" });
                reloadData();
              }}
              onDisputePenalty={async (penId, reason) => {
                await api.disputeSupplierPenalty(penId, reason);
                reloadData();
              }}
            />
          );
        })()}

        {effectiveRole === "delivery" && riderProfile && (
          <RiderPortal
            rider={riderProfile}
            activeOrder={riderActiveOrder}
            earnings={riderEarnings}
            pendingBalance={riderPendingBalance}
            totalDeliveries={riderTotalDeliveries}
            onToggleStatus={async (isOnline) => {
              try {
                const updated = await api.toggleRiderStatus(riderProfile.id, isOnline);
                setRiderProfile(updated);
                reloadData();
              } catch (err) {
                const msg =
                  err instanceof Error
                    ? err.message
                    : "Unable to change duty status until verified.";
                setLiveToast(msg);
                setTimeout(() => setLiveToast(null), 5000);
              }
            }}
            onResubmitDetails={async (payload) => {
              const res = await api.resubmitRiderDetails(payload);
              if (res.success && res.rider) {
                setRiderProfile(res.rider);
                reloadData();
                setLiveToast("Details resubmitted! Waiting for Omnibazaar verification.");
                setTimeout(() => setLiveToast(null), 5000);
              }
              return res;
            }}
            onOrderAction={handleRiderOrderAction}
          />
        )}

        {effectiveRole === "delivery" && !riderProfile && (
          <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#475467]">
            Loading your delivery partner dashboard...
          </div>
        )}

      </main>

      {effectiveRole === "customer" && !cartOpen && !razorpayOpen && (
        <AiAssistant
          products={products.filter((p) => p.isApproved && suppliers.find((s) => s.id === p.supplierId)?.isOpen !== false)}
          cartItems={cartItems}
          appLanguage={language}
          placedOrder={placedOrder}
          onAdd={handleAssistantAdd}
          onSetQuantity={handleUpdateQuantity}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
        suppliers={suppliers}
        currentAddress={currentAddress}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToPayment={handleProceedToPayment}
      />

      {/* Ask Delivery Address Details or Current Location Before Payment */}
      <CheckoutAddressModal
        isOpen={checkoutAddressOpen}
        currentAddress={currentAddress}
        currentUser={currentUser}
        totalAmount={checkoutTotal}
        onClose={() => setCheckoutAddressOpen(false)}
        onConfirmAddress={async (confirmedAddress) => {
          setCurrentAddress(confirmedAddress);
          setCheckoutAddressOpen(false);
          if (currentUser) {
            try {
              const saved = await api.createAddress(confirmedAddress);
              if (saved?.id) setCurrentAddress(saved);
              reloadData();
            } catch {
              // Proceed with confirmedAddress even if address save request fails
            }
          }
          setRazorpayOpen(true);
        }}
      />

      {/* Product Details Modal (PDP) */}
      <ProductDetailModal
        product={selectedProduct}
        supplier={suppliers.find((s) => s.id === selectedProduct?.supplierId)}
        cartQuantity={
          selectedProduct
            ? cartItems.find((ci) => ci.productId === selectedProduct.id)?.quantity || 0
            : 0
        }
        isFavoriteProduct={selectedProduct ? favoriteProductIds.includes(selectedProduct.id) : false}
        isFavoriteSupplier={
          selectedProduct?.supplierId ? favoriteSupplierIds.includes(selectedProduct.supplierId) : false
        }
        onToggleFavoriteProduct={handleToggleFavoriteProduct}
        onToggleFavoriteSupplier={handleToggleFavoriteSupplier}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
        language={language}
      />

      {/* Razorpay Prepaid Payment Gateway Modal */}
      <RazorpayModal
        isOpen={razorpayOpen}
        amount={checkoutTotal}
        customerName={currentAddress.recipientName}
        customerPhone={currentAddress.phone}
        orderSummary={{
          itemsCount: checkoutItems.reduce((acc, i) => acc + i.quantity, 0),
          subtotal: checkoutSubtotal,
          deliveryFee: 20,
          shopName:
            checkoutStoreCount > 1
              ? `${checkoutSupplier?.shopName || "Primary Store"} + ${checkoutStoreCount - 1} partner ${checkoutStoreCount - 1 === 1 ? "store" : "stores"}`
              : checkoutSupplier?.shopName || "Omnibazaar Merchant Partner",
        }}
        onClose={() => {
          setRazorpayOpen(false);
          setActiveCheckoutCombined(false);
        }}
        onPaymentSuccess={handlePaymentSuccess}
      />

      {/* Live Order Radar & Timeline Modal */}
      <OrderTrackingModal
        order={selectedOrderForTracking}
        onClose={() => setSelectedOrderForTracking(null)}
      />

      {/* Legal & Regulatory Compliance Modal (also serves as one-time login Terms gate) */}
      <LegalModal
        isOpen={legalOpen || pendingAuth !== null}
        requireAcceptance={pendingAuth !== null}
        pendingUserName={
          pendingAuth?.kind === "user"
            ? pendingAuth.user.fullName
            : pendingAuth?.kind === "supplier"
            ? pendingAuth.supplier.ownerName
            : pendingAuth?.kind === "rider"
            ? pendingAuth.rider.fullName
            : undefined
        }
        onClose={() => setLegalOpen(false)}
        onAccept={() => {
          try {
            localStorage.setItem("flashbazaar_terms_accepted", "true");
            localStorage.setItem("flashbazaar_terms_accepted_at", new Date().toISOString());
          } catch {
            // ignore storage errors
          }
          setTermsAccepted(true);
          const auth = pendingAuth;
          setPendingAuth(null);
          if (!auth) return;
          if (auth.kind === "user") {
            const resolvedRole: Exclude<UserRole, "admin"> = auth.profiles?.supplierProfile
              ? "supplier"
              : auth.profiles?.riderProfile
              ? "delivery"
              : auth.role === "admin"
              ? "customer"
              : auth.role;
            setCurrentUser({ ...auth.user, role: resolvedRole });
            if (auth.profiles?.supplierProfile) {
              setSupplierProfile(auth.profiles.supplierProfile);
              setCurrentRole("supplier");
              setLiveToast(`Welcome back, ${auth.profiles.supplierProfile.shopName}!`);
            } else if (auth.profiles?.riderProfile) {
              setRiderProfile(auth.profiles.riderProfile);
              setCurrentRole("delivery");
              setLiveToast(`Welcome back, ${auth.profiles.riderProfile.fullName}!`);
            } else {
              setCurrentRole("customer");
              setLiveToast(`Signed in as ${auth.user.fullName}`);
            }
          } else if (auth.kind === "supplier") {
            setCurrentUser({
              id: auth.supplier.userId,
              fullName: auth.supplier.ownerName || auth.supplier.shopName,
              phone: auth.supplier.phone,
              email: auth.supplier.email,
              role: "supplier",
              status: "active",
              createdAt: auth.supplier.createdAt,
            });
            setSupplierProfile(auth.supplier);
            setCurrentRole("supplier");
            reloadData();
            setLiveToast(`Store "${auth.supplier.shopName}" registered and live!`);
          } else if (auth.kind === "rider") {
            setCurrentUser({
              id: auth.rider.userId,
              fullName: auth.rider.fullName,
              phone: auth.rider.phone,
              role: "delivery",
              status: "active",
              createdAt: auth.rider.createdAt,
            });
            setRiderProfile(auth.rider);
            setCurrentRole("delivery");
            reloadData();
            setLiveToast(`Delivery Partner "${auth.rider.fullName}" onboarded!`);
          }
          setTimeout(() => setLiveToast(null), 4000);
        }}
        onDecline={() => {
          setPendingAuth(null);
          void api.logoutSession().catch(() => {});
          setLiveToast("Please accept Terms & Conditions to sign in to your account.");
          setTimeout(() => setLiveToast(null), 4000);
        }}
      />

      {/* Customer Support & Grievance Desk Modal */}
      <ComplaintsModal
        isOpen={complaintsOpen}
        onClose={() => setComplaintsOpen(false)}
        complaints={complaints}
        onCreateComplaint={async (data) => {
          await api.createComplaint({
            userId: currentUser?.id || "usr-cust-1",
            userName: currentUser?.fullName || currentAddress.recipientName,
            ...data,
          });
          reloadData();
        }}
      />

      {/* Sign-In, Mobile OTP & Partner Onboarding Modal */}
      <AuthOnboardingModal
        isOpen={authModalOpen}
        language={language}
        onChangeLanguage={handleChangeLanguage}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user, role, profiles) => {
          if (!termsAccepted) {
            setPendingAuth({ kind: "user", user, role, profiles });
            return;
          }
          const resolvedRole: Exclude<UserRole, "admin"> = profiles?.supplierProfile
            ? "supplier"
            : profiles?.riderProfile
            ? "delivery"
            : role === "admin"
            ? "customer"
            : role;
          setCurrentUser({ ...user, role: resolvedRole });
          if (profiles?.supplierProfile) {
            setSupplierProfile(profiles.supplierProfile);
            setCurrentRole("supplier");
            setLiveToast(`Welcome back, ${profiles.supplierProfile.shopName}!`);
          } else if (profiles?.riderProfile) {
            setRiderProfile(profiles.riderProfile);
            setCurrentRole("delivery");
            setLiveToast(`Welcome back, ${profiles.riderProfile.fullName}!`);
          } else {
            setCurrentRole("customer");
            setLiveToast(`Signed in as ${user.fullName}`);
          }
          setTimeout(() => setLiveToast(null), 4000);
        }}
        onSupplierRegistered={(supplier) => {
          if (!termsAccepted) {
            setPendingAuth({ kind: "supplier", supplier });
            return;
          }
          setCurrentUser({
            id: supplier.userId,
            fullName: supplier.ownerName || supplier.shopName,
            phone: supplier.phone,
            email: supplier.email,
            role: "supplier",
            status: "active",
            createdAt: supplier.createdAt,
          });
          setSupplierProfile(supplier);
          setCurrentRole("supplier");
          reloadData();
          setLiveToast(`Store "${supplier.shopName}" registered and live!`);
          setTimeout(() => setLiveToast(null), 4000);
        }}
        onRiderRegistered={(rider) => {
          if (!termsAccepted) {
            setPendingAuth({ kind: "rider", rider });
            return;
          }
          setCurrentUser({
            id: rider.userId,
            fullName: rider.fullName,
            phone: rider.phone,
            role: "delivery",
            status: "active",
            createdAt: rider.createdAt,
          });
          setRiderProfile(rider);
          setCurrentRole("delivery");
          reloadData();
          setLiveToast(
            rider.verificationStatus === "approved" && rider.isVerified
              ? `Delivery Partner "${rider.fullName}" verified and approved!`
              : rider.verificationStatus === "rejected"
              ? `Verification rejected for "${rider.fullName}": ${rider.verificationNotes || "Please review details."}`
              : `Application submitted for "${rider.fullName}" — pending Omnibazaar verification.`
          );
          setTimeout(() => setLiveToast(null), 5000);
        }}
      />

      {/* Bottom Sticky Bar for Mobile Quick Checkout if Cart has items */}
      {effectiveRole === "customer" && cartItems.length > 0 && !cartOpen && !razorpayOpen && (
        <div className="fixed bottom-0 left-0 right-0 p-3 bg-[#F6F7F9] border-t border-[#E4E7EC] shadow-lg z-30 md:hidden flex items-center justify-between">
          <div>
            <span className="text-xs text-[#667085] block">
              {cartItems.reduce((acc, i) => acc + i.quantity, 0)} items in Basket
            </span>
            <span className="text-sm font-bold font-mono text-[#111A2E] tabular-nums">
              ₹{cartItems.reduce((acc, i) => acc + i.product.price * i.quantity, 0) + 20} (incl. ₹20 Delivery)
            </span>
          </div>
          <button
            onClick={() => setCartOpen(true)}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-[#F6F7F9] bg-[#14284B] hover:bg-[#213B6B] cursor-pointer"
          >
            View Basket
          </button>
        </div>
      )}

      {/* Royal Classic Footer */}
      <footer className="mt-16 bg-[#101815] text-[#C3C9D4] py-10 px-4 sm:px-6 lg:px-8 border-t border-[#26302B] text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-[#F6F7F9] font-semibold text-base tracking-tight">
              {storefront.footerBrandText || "Omnibazaar Technologies India Pvt. Ltd."}
            </span>
            <span aria-hidden="true" className="text-[#475467]">·</span>
            <span className="text-[#98A2B3] font-mono">FSSAI 10024011009821</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-[11px]">
            <button onClick={() => setLegalOpen(true)} className="hover:text-[#FF8A3D] transition-colors cursor-pointer">
              Consumer Protection 2020 Rules
            </button>
            <button onClick={() => setLegalOpen(true)} className="hover:text-[#FF8A3D] transition-colors cursor-pointer">
              FSSAI & Metrology
            </button>
            <button onClick={() => setLegalOpen(true)} className="hover:text-[#FF8A3D] transition-colors cursor-pointer">
              ₹20 Delivery & Penalty Terms
            </button>
            <button onClick={() => setComplaintsOpen(true)} className="hover:text-[#FF8A3D] transition-colors cursor-pointer">
              Grievance Officer
            </button>
          </div>

          <p className="text-[11px] text-[#667085]">
            © {new Date().getFullYear()} Omnibazaar. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
