import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  Zap,
  Clock,
  ShoppingBag,
  ShieldCheck,
  Heart,
  Store,
  CheckCircle2,
  ArrowRight,
  X,
  Mail,
  Phone,
  HelpCircle,
} from "lucide-react";
import { CategoryGrid } from "./CategoryGrid";
import { ProductCard } from "./ProductCard";
import { Catalog } from "./Catalog";
import { INITIAL_STOREFRONT_CONFIG } from "../data/marketplaceCatalog";
import { t, type AppLanguage } from "../lib/i18n";
import { matchesProductQuery, translateCategory } from "../lib/teluguCatalog";
import {
  createWantedItemFromProduct,
  createWantedItemFromTerm,
  findBestShopForItems,
  normalizeProductKey,
  parseSearchTerms,
  type WantedOrderItem,
} from "../lib/shopMatcher";
import type {
  Category,
  Product,
  SupplierProfile,
  CustomerAddress,
  CartItem,
  Order,
  StorefrontConfig,
} from "../types/marketplace";

interface CustomerPortalProps {
  storefront: StorefrontConfig;
  categories: Category[];
  products: Product[];
  suppliers: Array<SupplierProfile & { distanceKm?: number; estimatedDeliveryMins?: number; isDeliverable?: boolean }>;
  currentAddress: CustomerAddress;
  cartItems: CartItem[];
  orders: Order[];
  favoriteProductIds: string[];
  favoriteSupplierIds: string[];
  onToggleFavoriteProduct: (productId: string) => void;
  onToggleFavoriteSupplier: (supplierId: string) => void;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onApplyBestShopOrder: (supplierId: string, matchedProducts: Product[]) => void;
  onViewProductDetails: (product: Product) => void;
  onTrackOrder: (order: Order) => void;
  activeViewTab: string;
  onNavigateTab?: (tab: string) => void;
  onOpenComplaints: () => void;
  language?: AppLanguage;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  storefront,
  categories,
  products,
  suppliers,
  currentAddress,
  cartItems,
  orders,
  favoriteProductIds,
  favoriteSupplierIds,
  onToggleFavoriteProduct,
  onToggleFavoriteSupplier,
  onAddToCart,
  onUpdateQuantity,
  onApplyBestShopOrder,
  onViewProductDetails,
  onTrackOrder,
  activeViewTab,
  onNavigateTab,
  onOpenComplaints,
  language = "en",
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [sortBy] = useState<"featured" | "price_asc" | "price_desc">("featured");
  const [favoritesSubTab, setFavoritesSubTab] = useState<"items" | "shops">("items");
  const [wantedItems, setWantedItems] = useState<WantedOrderItem[]>([]);
  const [shopSearch, setShopSearch] = useState("");
  const [onlyOpenShops, setOnlyOpenShops] = useState(false);

  const configuredSlides = (storefront.heroSlides || []).filter((s) => s.isActive);
  const heroSlides =
    configuredSlides.length > 0 ? configuredSlides : INITIAL_STOREFRONT_CONFIG.heroSlides;

  const [activeReelIdx, setActiveReelIdx] = useState(0);

  useEffect(() => {
    setActiveReelIdx((prev) => (prev >= heroSlides.length ? 0 : prev));
  }, [heroSlides.length]);

  useEffect(() => {
    if (activeViewTab !== "home" || heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveReelIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [activeViewTab, heroSlides.length]);

  const activeReel = heroSlides[activeReelIdx % heroSlides.length] || heroSlides[0];

  const multiSearchTerms = useMemo(() => parseSearchTerms(searchQuery), [searchQuery]);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      if (!p.isActive) return false;
      if (selectedCategoryId && p.categoryId !== selectedCategoryId) return false;
      if (selectedSupplierId && p.supplierId !== selectedSupplierId) return false;
      if (searchQuery.trim()) {
        if (multiSearchTerms.length > 0) {
          return multiSearchTerms.some((term) => matchesProductQuery(p, term));
        }
        return matchesProductQuery(p, searchQuery);
      }
      return true;
    });

    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, selectedCategoryId, selectedSupplierId, searchQuery, multiSearchTerms, sortBy]);

  const recommendation = useMemo(
    () => findBestShopForItems(wantedItems, products, suppliers),
    [wantedItems, products, suppliers]
  );

  const togglePickProductForBestShop = (product: Product) => {
    const key = normalizeProductKey(product.name);
    setWantedItems((prev) => {
      const exists = prev.some((item) => item.canonicalKey === key);
      if (exists) {
        return prev.filter((item) => item.canonicalKey !== key);
      }
      return [...prev, createWantedItemFromProduct(product)];
    });
  };

  const handleAutoPickCommaSearch = () => {
    if (multiSearchTerms.length === 0) return;
    setWantedItems((prev) => {
      const next = [...prev];
      for (const term of multiSearchTerms) {
        const wanted = createWantedItemFromTerm(term);
        if (!next.some((w) => w.canonicalKey === wanted.canonicalKey)) {
          next.push(wanted);
        }
      }
      return next;
    });
  };

  const handlePickCurrentSearchTerm = () => {
    const cleaned = searchQuery.trim();
    if (cleaned.length < 2) return;
    const firstMatch = filtered[0];
    const wanted = firstMatch
      ? createWantedItemFromProduct(firstMatch)
      : createWantedItemFromTerm(cleaned);
    setWantedItems((prev) => {
      if (prev.some((w) => w.canonicalKey === wanted.canonicalKey)) return prev;
      return [...prev, wanted];
    });
  };

  const isProductPicked = (product: Product) => {
    const key = normalizeProductKey(product.name);
    return wantedItems.some((item) => item.canonicalKey === key);
  };

  const getCartQuantity = (productId: string) => {
    const item = cartItems.find((ci) => ci.productId === productId);
    return item ? item.quantity : 0;
  };

  const getSupplierName = (supplierId: string) => {
    const s = suppliers.find((supp) => supp.id === supplierId);
    return s ? s.shopName : undefined;
  };

  const favoriteProducts = useMemo(
    () => products.filter((p) => favoriteProductIds.includes(p.id)),
    [products, favoriteProductIds]
  );

  const favoriteSuppliers = useMemo(
    () => suppliers.filter((s) => favoriteSupplierIds.includes(s.id)),
    [suppliers, favoriteSupplierIds]
  );

  // --- SHOPS DIRECTORY VIEW ---
  if (activeViewTab === "shops") {
    const q = shopSearch.trim().toLowerCase();
    const visibleShops = suppliers.filter((supp) => {
      if (onlyOpenShops && !supp.isOpen) return false;
      if (!q) return true;
      const cats = (supp.categories || []).join(" ").toLowerCase();
      return (
        supp.shopName.toLowerCase().includes(q) ||
        supp.address.toLowerCase().includes(q) ||
        supp.city.toLowerCase().includes(q) ||
        cats.includes(q)
      );
    });

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111A2E]">
              Partner Shops in {currentAddress.city}
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Browse verified neighborhood stores, check live availability, and save your favorites
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                placeholder="Search shops, area, or category..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E4E7EC] bg-white focus:outline-none focus:border-[#14284B]"
              />
            </div>
            <div className="inline-flex items-center p-1 bg-[#EEF0F4] rounded-lg border border-[#E4E7EC] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setOnlyOpenShops(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  !onlyOpenShops ? "bg-white text-[#14284B] shadow-xs" : "text-[#475467]"
                }`}
              >
                All ({suppliers.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyOpenShops(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  onlyOpenShops ? "bg-white text-[#14284B] shadow-xs" : "text-[#475467]"
                }`}
              >
                Open Now ({suppliers.filter((s) => s.isOpen).length})
              </button>
            </div>
          </div>
        </div>

        {visibleShops.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-[#E4E7EC] space-y-2">
            <Store className="w-10 h-10 text-[#C3C9D4] mx-auto" />
            <h3 className="font-serif text-lg font-semibold text-[#111A2E]">No Shops Found</h3>
            <p className="text-xs text-[#667085]">
              Try adjusting your search query or viewing all shops.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleShops.map((supp) => {
              const itemCount = products.filter((p) => p.supplierId === supp.id && p.isActive).length;
              const isFav = favoriteSupplierIds.includes(supp.id);
              return (
                <div
                  key={supp.id}
                  className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden flex flex-col justify-between hover:border-[#D4560F] hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
                >
                  <div>
                    <div className="h-36 bg-[#F2F4F7] relative overflow-hidden">
                      <img
                        src={supp.bannerUrl || storefront.allEssentialsImageUrl}
                        alt={supp.shopName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover-touch-motion"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteSupplier(supp.id)}
                        aria-label={isFav ? `Remove ${supp.shopName} from favorite shops` : `Save ${supp.shopName} to favorite shops`}
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-xs cursor-pointer transition-transform active:scale-125 ${
                          isFav
                            ? "bg-rose-600 text-white"
                            : "bg-white/90 text-[#475467] hover:text-rose-600"
                        }`}
                      >
                        <Heart key={isFav ? "shop-fav-on" : "shop-fav-off"} className={`w-4 h-4 animate-pop ${isFav ? "fill-current" : ""}`} />
                      </button>
                      <span
                        className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-semibold ${
                          supp.isOpen
                            ? "bg-[#14284B] text-[#F6F7F9]"
                            : "bg-[#111A2E]/80 text-[#DDE1E8]"
                        }`}
                      >
                        {supp.isOpen ? "Open Now" : "Closed"}
                      </span>
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <span className="font-semibold text-sm block truncate">{supp.shopName}</span>
                        <span className="text-[11px] text-white/90">
                          ★ {supp.rating} · ~{supp.estimatedDeliveryMins || 7} mins · {supp.distanceKm || 1.2} km
                        </span>
                      </div>
                    </div>
                    <div className="p-4 space-y-2 text-xs">
                      <p className="text-[#475467] line-clamp-2">{supp.address}, {supp.city}</p>
                      <p className="text-[#667085] font-mono tabular-nums">
                        {itemCount} items available · PIN {supp.pinCode}
                      </p>
                      {supp.categories && supp.categories.length > 0 && (
                        <p className="text-[11px] text-[#14284B] truncate">
                          {supp.categories.slice(0, 3).join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSupplierId(supp.id);
                        setSelectedCategoryId(null);
                        onNavigateTab?.("home");
                        setTimeout(() => {
                          document.getElementById("catalog-products")?.scrollIntoView({ behavior: "smooth" });
                        }, 100);
                      }}
                      className="w-full py-2.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                    >
                      <span>Browse Store Inventory</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#FF8A3D]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- FAVORITES VIEW (2 Options: Favorite Items & Favorite Shops) ---
  if (activeViewTab === "favorites") {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111A2E]">
              Your Saved Favorites
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Quick access to your saved items and trusted neighborhood stores
            </p>
          </div>

          {/* 2 Options Segmented Switcher */}
          <div className="inline-flex items-center p-1 bg-[#EEF0F4] rounded-xl border border-[#E4E7EC] self-start">
            <button
              type="button"
              onClick={() => setFavoritesSubTab("items")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                favoritesSubTab === "items"
                  ? "bg-white text-[#14284B] shadow-xs"
                  : "text-[#475467] hover:text-[#111A2E]"
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Favorite Items ({favoriteProducts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setFavoritesSubTab("shops")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                favoritesSubTab === "shops"
                  ? "bg-white text-[#14284B] shadow-xs"
                  : "text-[#475467] hover:text-[#111A2E]"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Favorite Shops ({favoriteSuppliers.length})</span>
            </button>
          </div>
        </div>

        {favoritesSubTab === "items" ? (
          favoriteProducts.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#E4E7EC] space-y-3">
              <Heart className="w-10 h-10 text-[#C3C9D4] mx-auto" />
              <h3 className="font-serif text-lg font-semibold text-[#111A2E]">
                No Favorite Items Yet
              </h3>
              <p className="text-xs text-[#667085] max-w-sm mx-auto">
                Tap the heart icon on any product in the storefront to save it here for instant reordering.
              </p>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab("home")}
                  className="px-5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold cursor-pointer"
                >
                  Browse Storefront
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              {favoriteProducts.map((prod) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  supplierName={getSupplierName(prod.supplierId)}
                  cartQuantity={getCartQuantity(prod.id)}
                  isFavorite={true}
                  isPickedForOrder={isProductPicked(prod)}
                  onAddToCart={onAddToCart}
                  onUpdateQuantity={onUpdateQuantity}
                  onViewDetails={onViewProductDetails}
                  onToggleFavorite={onToggleFavoriteProduct}
                  onTogglePickForOrder={togglePickProductForBestShop}
                />
              ))}
            </div>
          )
        ) : favoriteSuppliers.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-[#E4E7EC] space-y-3">
            <Store className="w-10 h-10 text-[#C3C9D4] mx-auto" />
            <h3 className="font-serif text-lg font-semibold text-[#111A2E]">
              No Favorite Shops Yet
            </h3>
            <p className="text-xs text-[#667085] max-w-sm mx-auto">
              Tap the heart icon on any local shop card to save your favorite stores here.
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("shops")}
                className="px-5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold cursor-pointer"
              >
                Explore Partner Shops
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {favoriteSuppliers.map((supp) => {
              const itemCount = products.filter((p) => p.supplierId === supp.id && p.isActive).length;
              return (
                <div
                  key={supp.id}
                  className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden flex flex-col justify-between hover:border-[#D4560F] transition-colors"
                >
                  <div>
                    <div className="h-32 bg-[#F2F4F7] relative overflow-hidden">
                      <img
                        src={supp.bannerUrl || storefront.allEssentialsImageUrl}
                        alt={supp.shopName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteSupplier(supp.id)}
                        aria-label={`Remove ${supp.shopName} from favorite shops`}
                        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <span className="font-semibold text-sm block truncate">{supp.shopName}</span>
                        <span className="text-[11px] text-white/85">
                          ★ {supp.rating} · ~{supp.estimatedDeliveryMins || 7} mins · {supp.isOpen ? "Open" : "Closed"}
                        </span>
                      </div>
                    </div>
                    <div className="p-4 space-y-1.5 text-xs">
                      <p className="text-[#475467] truncate">{supp.address}</p>
                      <p className="text-[#667085] font-mono tabular-nums">
                        {itemCount} items stocked · {supp.distanceKm || 1.2} km away
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSupplierId(supp.id);
                        setSelectedCategoryId(null);
                        onNavigateTab?.("home");
                        setTimeout(() => {
                          document.getElementById("catalog-products")?.scrollIntoView({ behavior: "smooth" });
                        }, 100);
                      }}
                      className="w-full py-2.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Browse Store Inventory</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- ORDERS HISTORY VIEW ---
  if (activeViewTab === "orders") {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 animate-fade-up">
        <div className="flex items-baseline justify-between mb-6 border-b border-[#E4E7EC] pb-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#111A2E]">
              Your Order History
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Track active concierge deliveries, bills & refund statuses
            </p>
          </div>
          <span className="text-xs font-medium text-[#14284B] tabular-nums">
            {orders.length} Total Orders
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-[#E4E7EC]">
            <ShoppingBag className="w-10 h-10 text-[#C3C9D4] mx-auto mb-3" />
            <h3 className="font-serif text-lg font-semibold text-[#111A2E]">No orders placed yet</h3>
            <p className="text-xs text-[#667085] mt-1 max-w-xs mx-auto">
              Explore curated essentials from verified neighborhood stores in {currentAddress.city}.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isDelivered = order.status === "Delivered";
              const isCancelled = order.status === "Cancelled" || order.status === "Supplier Rejected";

              return (
                <div
                  key={order.id}
                  className="p-5 rounded-xl border border-[#E4E7EC] bg-white hover:border-[#D4560F]/70 transition-colors space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EEF0F4] pb-3">
                    <div>
                      <div className="flex items-center gap-2.5 text-xs">
                        <span className="font-bold text-sm text-[#111A2E] font-mono">
                          #{order.orderNumber}
                        </span>
                        <span aria-hidden="true" className="text-[#C3C9D4]">·</span>
                        <span
                          className={`font-semibold ${
                            isDelivered
                              ? "text-[#14284B]"
                              : isCancelled
                              ? "text-rose-700"
                              : "text-[#D4560F]"
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#667085] mt-1">
                        Store: <strong className="text-[#111A2E] font-medium">{order.supplierName}</strong> ·{" "}
                        {new Date(order.createdAt).toLocaleDateString()} at{" "}
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-base font-bold font-mono text-[#111A2E] block tabular-nums">
                          ₹{order.totalAmount}
                        </span>
                        <span className="text-[11px] text-[#667085]">Prepaid (incl. ₹20 Delivery)</span>
                      </div>

                      <button
                        onClick={() => onTrackOrder(order)}
                        className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Zap className="w-3.5 h-3.5 text-[#FF8A3D]" />
                        <span>Track Order</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475467] pt-1">
                    <div className="truncate">
                      <span>Destination: </span>
                      <strong className="text-[#111A2E] font-medium">
                        {order.deliveryAddress.label} ({order.deliveryAddress.addressLine1})
                      </strong>
                    </div>

                    {!isDelivered && !isCancelled && (
                      <div className="font-mono text-xs font-semibold text-[#14284B]">
                        Delivery PIN: {order.deliveryOtp}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Editable Main Images Section Banner */}
      {activeViewTab !== "categories" &&
        storefront.showMainBanner !== false &&
        storefront.mainBannerImageUrl && (
          <section className="rounded-2xl overflow-hidden border border-[#E4E7EC] bg-[#FAF8F4] shadow-sm">
            <img
              src={storefront.mainBannerImageUrl}
              alt={`${storefront.brandName} — Your Everyday Everything Store`}
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover"
            />
          </section>
        )}

      {/* Classic Royal Showcase Hero (Pure Visuals — Motion & Category Reel Buttons Hidden) */}
      {activeViewTab !== "categories" && (() => {
        const heroBg = activeReel.bgColor || "#0C1528";
        const heroEyebrowColor = activeReel.eyebrowColor || "#FF8A3D";
        const heroTextColor = activeReel.textColor || "#F6F7F9";
        const heroCtaBg = activeReel.ctaBgColor || "#FF8A3D";
        const heroCtaText = activeReel.ctaTextColor || "#111A2E";
        const heroDiscount = activeReel.discountText?.trim() || "";
        const heroDiscountBg = activeReel.discountBgColor || "#D4560F";

        return (
          <section
            style={{ backgroundColor: heroBg }}
            className="relative rounded-2xl overflow-hidden border border-[#2C3530] min-h-[340px] sm:min-h-[410px] flex items-center shadow-lg"
          >
            <div className="absolute inset-0 z-0 overflow-hidden">
              <img
                key={activeReel.id}
                src={activeReel.imageUrl}
                alt={activeReel.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover animate-ken-burns"
              />
              <div
                style={{
                  background: `linear-gradient(to right, ${heroBg}eb, ${heroBg}ad, ${heroBg}33)`,
                }}
                className="absolute inset-0"
              />
              <div
                style={{
                  background: `linear-gradient(to top, ${heroBg}bf, transparent)`,
                }}
                className="absolute inset-0"
              />
            </div>

            <div key={activeReel.id} className="relative z-10 max-w-2xl px-7 sm:px-14 py-12 space-y-4 animate-fade-up">
              <div className="flex flex-wrap items-center gap-2.5">
                {heroDiscount && (
                  <span
                    style={{ backgroundColor: heroDiscountBg }}
                    className="inline-block px-3 py-1 rounded-full text-[11px] font-bold tracking-wide text-white shadow-sm"
                  >
                    {heroDiscount}
                  </span>
                )}
                <p
                  style={{ color: heroEyebrowColor }}
                  className="text-xs font-medium tracking-widest uppercase"
                >
                  {activeReel.eyebrow}
                </p>
              </div>
              <h1
                style={{ color: heroTextColor }}
                className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-balance"
              >
                {activeReel.title}
              </h1>
              <p
                style={{ color: heroTextColor, opacity: 0.88 }}
                className="text-xs sm:text-sm leading-relaxed max-w-lg"
              >
                {activeReel.subtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(activeReel.categoryId);
                    document.getElementById("catalog-products")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  style={{ backgroundColor: heroCtaBg, color: heroCtaText }}
                  className="px-6 py-2.5 rounded-lg hover:brightness-105 active:scale-95 text-xs font-semibold tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  {activeReel.ctaLabel || "Explore Collection"}
                </button>
                <span
                  style={{ color: heroTextColor, opacity: 0.9 }}
                  className="text-xs font-medium flex items-center gap-1.5"
                >
                  <ShieldCheck style={{ color: heroEyebrowColor }} className="w-4 h-4" />
                  Flat ₹20 Delivery · Verified Neighbourhood Stores
                </span>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Search Bar & Smart Multi-Item Best-Shop Finder */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(language, "searchPlaceholder")}
              className="w-full pl-11 pr-28 py-3 rounded-xl border border-[#E4E7EC] bg-white text-xs sm:text-sm text-[#111A2E] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#14284B] transition-colors"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {searchQuery.trim().length >= 2 && multiSearchTerms.length === 0 && (
                <button
                  type="button"
                  onClick={handlePickCurrentSearchTerm}
                  className="px-2.5 py-1 rounded-md bg-[#14284B] text-[#F6F7F9] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  + Add to Compare
                </button>
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs font-medium text-[#667085] hover:text-[#111A2E] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="w-full sm:w-auto">
            
          </div>
        </div>

        {/* Comma-Separated Search Prompt Helper */}
        {multiSearchTerms.length > 0 && (
          <div className="p-3.5 rounded-xl bg-white border border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#475467]">
              <span>Detected shopping list ({multiSearchTerms.length} items): </span>
              <strong className="text-[#111A2E]">{multiSearchTerms.join(" · ")}</strong>
            </div>
            <button
              type="button"
              onClick={handleAutoPickCommaSearch}
              className="px-4 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Compare Stores & Find Lowest Price
            </button>
          </div>
        )}

        {/* Smart Shop Recommendation & Majority / Price Comparison Panel */}
        {wantedItems.length > 0 && (
          <div className="p-5 rounded-2xl bg-white border border-[#D4560F]/60 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EEF0F4] pb-3.5">
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#111A2E]">
                  Smart Best-Shop Selector ({wantedItems.length} {wantedItems.length === 1 ? "Item" : "Items"})
                </h3>
                <p className="text-xs text-[#667085]">
                  Selects the shop carrying the majority of your items — and if all stores stock them, picks the lowest total price.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWantedItems([])}
                className="text-xs font-medium text-[#667085] hover:text-rose-700 cursor-pointer self-start sm:self-auto"
              >
                Clear List
              </button>
            </div>

            {/* Picked Items Chips */}
            <div className="flex flex-wrap gap-2">
              {wantedItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F6F7F9] border border-[#E4E7EC] text-xs font-medium text-[#111A2E]"
                >
                  <span>{item.label}</span>
                  <button
                    type="button"
                    onClick={() => setWantedItems((prev) => prev.filter((w) => w.id !== item.id))}
                    className="text-[#667085] hover:text-rose-700 cursor-pointer"
                    aria-label={`Remove ${item.label}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>

            {recommendation.bestShop ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                {/* Recommended Winning Shop */}
                <div className="lg:col-span-2 p-4 rounded-xl bg-[#F6F7F9] border border-[#14284B]/25 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#14284B] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#14284B]" />
                        <span>
                          {recommendation.selectionReason === "all_items_lowest_price"
                            ? `Best Price Match · All ${recommendation.bestShop.matchedCount}/${recommendation.bestShop.totalWanted} items stocked at lowest total price`
                            : `Majority Match · Stocks ${recommendation.bestShop.matchedCount} of ${recommendation.bestShop.totalWanted} items`}
                        </span>
                      </p>
                      <h4 className="font-serif text-xl font-semibold text-[#111A2E] mt-0.5">
                        {recommendation.bestShop.supplier.shopName}
                      </h4>
                      <p className="text-xs text-[#667085]">
                        {recommendation.bestShop.supplier.address} · ~{recommendation.bestShop.supplier.estimatedDeliveryMins || 7} mins delivery
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <span className="text-xl font-bold font-mono text-[#14284B] tabular-nums block">
                        ₹{recommendation.bestShop.totalPrice}
                      </span>
                      {recommendation.savingsVsNextBest > 0 ? (
                        <span className="text-[11px] font-semibold text-[#14284B]">
                          Saves ₹{recommendation.savingsVsNextBest} vs next best shop
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#667085]">Best available rate</span>
                      )}
                    </div>
                  </div>

                  {/* Matched Items Breakdown inside Winning Shop */}
                  <div className="divide-y divide-[#E4E7EC] bg-white rounded-lg border border-[#E4E7EC] px-3">
                    {recommendation.bestShop.matchedItems.map((m) => (
                      <div key={m.product.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[#111A2E] block truncate">{m.product.name}</span>
                          <span className="text-[11px] text-[#667085]">{m.product.unit}</span>
                        </div>
                        <span className="font-mono font-bold text-[#111A2E] tabular-nums shrink-0">
                          ₹{m.price}
                        </span>
                      </div>
                    ))}
                  </div>

                  {recommendation.secondaryFulfillment && recommendation.secondaryFulfillment.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#FFF8E7] border border-[#E6D19A] space-y-1.5 text-xs text-[#6B4E16]">
                      <p className="font-semibold">
                        Multi-Store Rider Pickup Plan (Missing items auto-matched)
                      </p>
                      {recommendation.secondaryFulfillment.map((sec) => (
                        <div key={sec.supplier.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate">
                            + Pickup from <strong>{sec.supplier.shopName}</strong>:{" "}
                            {sec.items.map((i) => i.product.name).join(", ")}
                          </span>
                          <span className="font-mono font-semibold shrink-0">₹{sec.subtotal}</span>
                        </div>
                      ))}
                      <p className="text-[11px] opacity-90">
                        Routed to {recommendation.bestShop.supplier.shopName}; your rider collects parcels from all stores in a single ₹20 delivery.
                      </p>
                    </div>
                  )}

                  {recommendation.bestShop.missingItems.length > 0 &&
                    (!recommendation.secondaryFulfillment ||
                      recommendation.secondaryFulfillment.length === 0) && (
                      <p className="text-xs text-amber-800">
                        Not stocked at nearby open stores:{" "}
                        <strong>{recommendation.bestShop.missingItems.map((m) => m.label).join(", ")}</strong>
                      </p>
                    )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {(() => {
                      const hasSecondary =
                        recommendation.secondaryFulfillment &&
                        recommendation.secondaryFulfillment.length > 0;
                      const combinedTotal = hasSecondary
                        ? recommendation.bestShop.totalPrice +
                          recommendation.secondaryFulfillment.reduce((s, x) => s + x.subtotal, 0)
                        : recommendation.bestShop.totalPrice;
                      const combinedCount = hasSecondary
                        ? recommendation.combinedProducts.length
                        : recommendation.bestShop.matchedCount;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            const best = recommendation.bestShop;
                            if (!best) return;
                            onApplyBestShopOrder(
                              best.supplier.id,
                              hasSecondary
                                ? recommendation.combinedProducts
                                : best.matchedItems.map((m) => m.product)
                            );
                          }}
                          className="px-5 py-2.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all"
                        >
                          <span>
                            {hasSecondary
                              ? `Order All ${combinedCount} Items (Multi-Store Pickup · ₹${combinedTotal + 20})`
                              : `Order ${combinedCount} Items from ${recommendation.bestShop.supplier.shopName} (₹${combinedTotal + 20} incl. Delivery)`}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => setSelectedSupplierId(recommendation.bestShop!.supplier.id)}
                      className="px-4 py-2.5 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#EEF1F5] text-[#111A2E] text-xs font-semibold cursor-pointer"
                    >
                      View Only This Shop
                    </button>
                  </div>
                </div>

                {/* Competing Stores Comparison Column */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#475467] uppercase tracking-wider">
                    Store Comparison ({recommendation.evaluations.length})
                  </p>
                  <div className="space-y-2">
                    {recommendation.evaluations.map((ev, index) => (
                      <div
                        key={ev.supplier.id}
                        className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                          index === 0
                            ? "border-[#14284B] bg-[#14284B]/5"
                            : "border-[#E4E7EC] bg-white"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#111A2E] block truncate">
                            {index === 0 ? "★ " : ""}{ev.supplier.shopName}
                          </span>
                          <span className="text-[11px] text-[#667085]">
                            {ev.matchedCount}/{ev.totalWanted} items stocked · {ev.supplier.isOpen ? "Open" : "Closed"}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-[#111A2E] tabular-nums block">
                            ₹{ev.totalPrice}
                          </span>
                          {index === 0 && (
                            <span className="text-[10px] font-semibold text-[#14284B]">Selected</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#667085]">
                No nearby open stores currently carry those exact items. Try adjusting search terms.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Curated Departments */}
      <CategoryGrid
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        layout={activeViewTab === "categories" ? "grid" : "carousel"}
        allEssentialsImageUrl={storefront.allEssentialsImageUrl}
        language={language}
      />

      {/* Local Partner Stores (Choose Shop Yourself + Add to Favorite Shops) */}
      <section className="pt-2 border-t border-[#E4E7EC] space-y-4">
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#111A2E]">
              {t(language, "trustedStores")} {currentAddress.city}
            </h2>
            <span className="text-xs text-[#667085]">· Choose a shop or save to Favorites</span>
          </div>
          {selectedSupplierId && (
            <button
              onClick={() => setSelectedSupplierId(null)}
              className="text-xs font-medium text-[#14284B] hover:text-[#D4560F] underline underline-offset-4 cursor-pointer"
            >
              Show All Stores
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((supp) => {
            const isSelected = selectedSupplierId === supp.id;
            const isFavShop = favoriteSupplierIds.includes(supp.id);
            return (
              <div
                key={supp.id}
                className={`p-4 rounded-xl border transition-all duration-200 bg-white flex flex-col justify-between ${
                  isSelected
                    ? "border-[#14284B] ring-1 ring-[#14284B]/20"
                    : "border-[#E4E7EC] hover:border-[#D4560F]/70"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSupplierId(isSelected ? null : supp.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="font-semibold text-sm text-[#111A2E] block truncate hover:text-[#14284B]">
                        {supp.shopName}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-medium text-[#D4560F] font-mono tabular-nums">
                        ★ {supp.rating}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteSupplier(supp.id)}
                        aria-label={
                          isFavShop
                            ? `Remove ${supp.shopName} from favorite shops`
                            : `Add ${supp.shopName} to favorite shops`
                        }
                        title={isFavShop ? "Saved in Favorite Shops" : "Save to Favorite Shops"}
                        className={`p-1.5 rounded-full border transition-all active:scale-125 cursor-pointer ${
                          isFavShop
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-[#F6F7F9] text-[#475467] border-[#E4E7EC] hover:text-rose-600"
                        }`}
                      >
                        <Heart key={isFavShop ? "fav-shop-on" : "fav-shop-off"} className={`w-3.5 h-3.5 animate-pop ${isFavShop ? "fill-current" : ""}`} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#667085] mt-1 truncate">
                    {supp.address}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#EEF0F4] flex items-center justify-between gap-2 text-xs text-[#475467]">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1 text-[#14284B] font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      ~{supp.estimatedDeliveryMins || 7} mins
                    </span>
                    <span aria-hidden="true" className="text-[#C3C9D4]">·</span>
                    <span className="font-mono text-[#667085] tabular-nums">
                      {supp.distanceKm || 1.2} km
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSupplierId(isSelected ? null : supp.id)}
                    className={`text-[11px] font-semibold cursor-pointer ${
                      isSelected ? "text-[#14284B] underline" : "text-[#475467] hover:text-[#14284B]"
                    }`}
                  >
                    {isSelected ? "Selected Shop ✓" : "View Shop"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {cartItems.length > 0 && (
        <button
          type="button"
          onClick={() => setWantedItems(cartItems.map((c) => createWantedItemFromProduct(c.product)))}
          className="text-xs font-semibold text-[#14284B] underline underline-offset-4 cursor-pointer"
        >
          Find best-price shop for basket items
        </button>
      )}

      <Catalog
        title={
          selectedSupplierId
            ? getSupplierName(selectedSupplierId) || (language === "te" ? "ఎంచుకున్న షాప్" : "Selected shop")
            : selectedCategoryId
            ? translateCategory(
                categories.find((c) => c.id === selectedCategoryId)?.name || "",
                language
              )
            : language === "te"
            ? "అన్ని వస్తువులు"
            : "All products"
        }
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        items={filtered.filter((prod, idx, arr) => {
          const img = (prod.imageUrls[0] || "").trim();
          if (!img) return true;
          return arr.findIndex((other) => (other.imageUrls[0] || "").trim() === img) === idx;
        })}
        browsing={!searchQuery.trim()}
        buyAgainIds={orders.flatMap((o) => (o.items ?? []).map((i) => i.productId))}
        language={language}
        renderCard={(prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                supplierName={getSupplierName(prod.supplierId)}
                cartQuantity={getCartQuantity(prod.id)}
                isFavorite={favoriteProductIds.includes(prod.id)}
                isPickedForOrder={isProductPicked(prod)}
                onAddToCart={onAddToCart}
                onUpdateQuantity={onUpdateQuantity}
                onViewDetails={onViewProductDetails}
                onToggleFavorite={onToggleFavoriteProduct}
                onTogglePickForOrder={togglePickProductForBestShop}
                language={language}
              />
        )}
      />

      {/* Official Contact & Mail Support Footer Section */}
      <section className="mt-12 pt-8 border-t border-[#E4E7EC] bg-white rounded-2xl p-6 sm:p-8 border border-[#E4E7EC] shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#14284B]" />
              <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                {t(language, "supportHeading")}
              </h2>
            </div>
            <p className="text-xs text-[#667085] mt-1 max-w-xl leading-relaxed">
              Need assistance with an active order, delivery partner, or store payout? Reach out to our dedicated support team anytime via email or helpline.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenComplaints}
            className="px-5 py-3 rounded-xl bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-xs whitespace-nowrap shrink-0"
          >
            <Mail className="w-4 h-4 text-[#FF8A3D]" />
            <span>{t(language, "openSupportDesk")}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#EEF0F4]">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC]">
            <Mail className="w-5 h-5 text-[#14284B] shrink-0 mt-0.5" />
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] block">
                {t(language, "settingsEmail")}
              </span>
              <a
                href={`mailto:${storefront.supportEmail || "support@omnibazaar.in"}`}
                className="text-xs font-semibold text-[#111A2E] hover:text-[#14284B] transition-colors mt-0.5 block"
              >
                {storefront.supportEmail || "support@omnibazaar.in"}
              </a>
              <span className="text-[10px] text-[#667085] block mt-0.5">
                {storefront.supportHours || "24/7 Active"}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC]">
            <Phone className="w-5 h-5 text-[#14284B] shrink-0 mt-0.5" />
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] block">
                {t(language, "settingsTollFree")}
              </span>
              <a
                href={`tel:${(storefront.supportTollFree || "18003452999").replace(/[^\d+]/g, "")}`}
                className="text-xs font-semibold text-[#111A2E] hover:text-[#14284B] transition-colors mt-0.5 block font-mono"
              >
                {storefront.supportTollFree || "1800-FLASH-BAZAAR"}
              </a>
              <a
                href={`tel:${(storefront.supportPhone || "+914023456789").replace(/[^\d+]/g, "")}`}
                className="text-[10px] text-[#667085] hover:text-[#14284B] block mt-0.5"
              >
                {storefront.supportPhone || "+91 40 2345 6789"} ({storefront.supportHours || "24/7 Active"})
              </a>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC]">
            <ShieldCheck className="w-5 h-5 text-[#14284B] shrink-0 mt-0.5" />
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] block">
                {t(language, "settingsAddress")}
              </span>
              <span className="text-xs font-medium text-[#111A2E] mt-0.5 block">
                {storefront.supportAddress || "HITEC City, Hyderabad, Telangana 500081"}
              </span>
              <span className="text-[10px] text-[#667085] block mt-0.5">Consumer Redressal Officer</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
