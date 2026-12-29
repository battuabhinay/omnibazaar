import React, { useMemo, useState } from "react";
import {
  Store,
  Plus,
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Power,
  Edit,
  Trash2,
  ImagePlus,
  X,
  Bell,
  BarChart3,
  Truck,
  Calendar,
  TrendingUp,
} from "lucide-react";
import { CURATED_IMAGE_GALLERY } from "../data/marketplaceCatalog";
import type {
  SupplierProfile,
  Product,
  Order,
  OrderStatus,
  SupplierPenalty,
  Category,
} from "../types/marketplace";

interface SupplierPortalProps {
  supplier: SupplierProfile;
  ownedShops: SupplierProfile[];
  allProducts: Product[];
  allOrders: Order[];
  products: Product[];
  orders: Order[];
  penalties: SupplierPenalty[];
  categories: Category[];
  onSelectShop: (shopId: string) => void;
  onAddNewShop: (
    shopData: Record<string, unknown>
  ) => Promise<{ success?: boolean; supplier?: SupplierProfile; error?: string }>;
  onDeleteShop: (
    shopId: string
  ) => Promise<{ success?: boolean; removedId?: string; removedName?: string; error?: string }>;
  onToggleStoreStatus: (isOpen: boolean) => void;
  onOrderAction: (orderId: string, action: string, reason?: string) => void;
  onSaveProduct: (product: Partial<Product>) => void;
  onToggleStock: (productId: string, isActive: boolean, availableStock?: number) => void;
  onDeleteProduct: (productId: string) => void;
  onDisputePenalty: (penaltyId: string, reason: string) => void;
}

const TRACKING_STEPS: Array<{ label: string; statuses: OrderStatus[] }> = [
  { label: "New", statuses: ["Payment Pending", "Payment Successful", "Awaiting Supplier Acceptance"] },
  { label: "Accepted", statuses: ["Supplier Accepted"] },
  { label: "Preparing", statuses: ["Preparing"] },
  { label: "Packed", statuses: ["Packed", "Rider Assigned"] },
  { label: "On Way", statuses: ["Picked Up", "Out for Delivery"] },
  { label: "Delivered", statuses: ["Delivered"] },
];

function getStepIndex(status: OrderStatus): number {
  for (let i = 0; i < TRACKING_STEPS.length; i++) {
    if (TRACKING_STEPS[i].statuses.includes(status)) return i;
  }
  return -1;
}

function toDayKey(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toMonthKey(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function isCancelledStatus(status: OrderStatus): boolean {
  return ["Supplier Rejected", "Cancelled", "Cancellation Requested", "Refund Pending", "Refund Completed"].includes(
    status
  );
}

const ProductThumb: React.FC<{ src?: string; alt: string }> = ({ src, alt }) => {
  const [err, setErr] = useState(false);
  if (!src || err) {
    return (
      <div className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#E4E7EC] flex items-center justify-center text-[#14284B] shrink-0">
        <Package className="w-4 h-4 opacity-70" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErr(true)}
      className="w-10 h-10 rounded-lg object-cover bg-[#F2F4F7] border border-[#E4E7EC] shrink-0 hover-touch-motion"
    />
  );
};

export const SupplierPortal: React.FC<SupplierPortalProps> = ({
  supplier,
  ownedShops,
  allProducts,
  allOrders,
  products,
  orders,
  penalties,
  categories,
  onSelectShop,
  onAddNewShop,
  onDeleteShop,
  onToggleStoreStatus,
  onOrderAction,
  onSaveProduct,
  onToggleStock,
  onDeleteProduct,
  onDisputePenalty,
}) => {
  const [activeTab, setActiveTab] = useState<
    "orders" | "notifications" | "catalog" | "shops" | "revenue" | "penalties"
  >("orders");
  const [ordersFilter, setOrdersFilter] = useState<"all" | "new" | "active" | "completed">("all");
  const [notifFilter, setNotifFilter] = useState<"all" | "new" | "completed">("all");
  const [revenueScope, setRevenueScope] = useState<"active" | "all">("active");

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState("");
  const [pBrand, setPBrand] = useState("");
  const [pCategory, setPCategory] = useState(categories[0]?.id || "cat-1");
  const [pShopId, setPShopId] = useState(supplier.id);
  const [pPrice, setPPrice] = useState("");
  const [pMrp, setPMrp] = useState("");
  const [pUnit, setPUnit] = useState("");
  const [pStock, setPStock] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pImages, setPImages] = useState<string[]>([]);
  const [pImageUrlInput, setPImageUrlInput] = useState("");

  // Add Shop modal state (just shop name required)
  const [addShopModalOpen, setAddShopModalOpen] = useState(false);
  const [newShopName, setNewShopName] = useState("");
  const [shopSaveError, setShopSaveError] = useState<string | null>(null);
  const [shopSaving, setShopSaving] = useState(false);

  // Remove Shop modal state (by shop name)
  const [removeShopModalOpen, setRemoveShopModalOpen] = useState(false);
  const [removeTargetName, setRemoveTargetName] = useState("");
  const [removeShopError, setRemoveShopError] = useState<string | null>(null);
  const [shopRemoving, setShopRemoving] = useState(false);

  // Dispute modal state
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [selectedPenaltyId, setSelectedPenaltyId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");

  // Reject / Cancel reason modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [targetOrderId, setTargetOrderId] = useState<string | null>(null);
  const [cancelActionType, setCancelActionType] = useState<
    "reject_before_accept" | "cancel_after_accept"
  >("reject_before_accept");
  const [cancelReasonText, setCancelReasonText] = useState("");

  // Classified orders for active shop
  const newOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === "Awaiting Supplier Acceptance")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders]
  );

  const activeTrackingOrders = useMemo(
    () =>
      orders
        .filter((o) =>
          [
            "Supplier Accepted",
            "Preparing",
            "Packed",
            "Rider Assigned",
            "Picked Up",
            "Out for Delivery",
          ].includes(o.status)
        )
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()),
    [orders]
  );

  const completedOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === "Delivered")
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()),
    [orders]
  );

  const filteredOrdersList = useMemo(() => {
    if (ordersFilter === "new") return newOrders;
    if (ordersFilter === "active") return activeTrackingOrders;
    if (ordersFilter === "completed") return completedOrders;
    return [...orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [ordersFilter, newOrders, activeTrackingOrders, completedOrders, orders]);

  // Notifications strictly classified into New Orders & Completed Orders
  const notificationsList = useMemo(() => {
    const newNotifs = newOrders.map((order) => ({
      id: `notif-new-${order.id}`,
      type: "new" as const,
      title: `New Order #${order.orderNumber}`,
      subtitle: `${order.customerName} · ${order.items?.length || 1} item(s) · ₹${order.subtotal}`,
      timestamp: order.createdAt,
      order,
    }));
    const completedNotifs = completedOrders.map((order) => ({
      id: `notif-done-${order.id}`,
      type: "completed" as const,
      title: `Completed Order #${order.orderNumber}`,
      subtitle: `Delivered to ${order.customerName} · Revenue ₹${order.subtotal}`,
      timestamp: order.updatedAt || order.createdAt,
      order,
    }));

    const combined =
      notifFilter === "new"
        ? newNotifs
        : notifFilter === "completed"
        ? completedNotifs
        : [...newNotifs, ...completedNotifs];

    return combined.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [newOrders, completedOrders, notifFilter]);

  // Revenue analytics (per day & per month) for active shop or all owned shops
  const ownedShopIds = useMemo(() => new Set(ownedShops.map((s) => s.id)), [ownedShops]);

  const analyticsOrders = useMemo(() => {
    if (revenueScope === "all") {
      return allOrders.filter((o) => ownedShopIds.has(o.supplierId));
    }
    return orders;
  }, [revenueScope, allOrders, ownedShopIds, orders]);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayKey = toDayKey(now);
    const thisMonthKey = toMonthKey(now);

    const nonCancelled = analyticsOrders.filter((o) => !isCancelledStatus(o.status));
    const delivered = analyticsOrders.filter((o) => o.status === "Delivered");

    const todayOrders = nonCancelled.filter((o) => toDayKey(o.createdAt) === todayKey);
    const todayDelivered = delivered.filter((o) => toDayKey(o.updatedAt || o.createdAt) === todayKey);
    const todayRevenue = todayDelivered.reduce((s, o) => s + o.subtotal, 0);
    const todayGrossOrdersValue = todayOrders.reduce((s, o) => s + o.subtotal, 0);

    const monthOrders = nonCancelled.filter((o) => toMonthKey(o.createdAt) === thisMonthKey);
    const monthDelivered = delivered.filter(
      (o) => toMonthKey(o.updatedAt || o.createdAt) === thisMonthKey
    );
    const monthRevenue = monthDelivered.reduce((s, o) => s + o.subtotal, 0);
    const monthGrossOrdersValue = monthOrders.reduce((s, o) => s + o.subtotal, 0);

    const totalRevenue = delivered.reduce((s, o) => s + o.subtotal, 0);

    // Daily buckets — last 7 days + any older dates with orders (sorted desc)
    const dayMap = new Map<
      string,
      { dayKey: string; totalOrders: number; completedOrders: number; revenue: number; grossValue: number }
    >();

    for (let i = 0; i < 7; i++) {
      const dt = new Date(now);
      dt.setDate(now.getDate() - i);
      const k = toDayKey(dt);
      dayMap.set(k, { dayKey: k, totalOrders: 0, completedOrders: 0, revenue: 0, grossValue: 0 });
    }

    for (const o of nonCancelled) {
      const k = toDayKey(o.createdAt);
      if (!k) continue;
      const entry = dayMap.get(k) || {
        dayKey: k,
        totalOrders: 0,
        completedOrders: 0,
        revenue: 0,
        grossValue: 0,
      };
      entry.totalOrders += 1;
      entry.grossValue += o.subtotal;
      if (o.status === "Delivered") {
        entry.completedOrders += 1;
        entry.revenue += o.subtotal;
      }
      dayMap.set(k, entry);
    }

    const dailySeries = Array.from(dayMap.values())
      .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
      .slice(0, 14);

    // Monthly buckets — last 6 months + any older months with orders
    const monthMap = new Map<
      string,
      { monthKey: string; totalOrders: number; completedOrders: number; revenue: number; grossValue: number }
    >();

    for (let i = 0; i < 6; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = toMonthKey(dt);
      monthMap.set(k, { monthKey: k, totalOrders: 0, completedOrders: 0, revenue: 0, grossValue: 0 });
    }

    for (const o of nonCancelled) {
      const k = toMonthKey(o.createdAt);
      if (!k) continue;
      const entry = monthMap.get(k) || {
        monthKey: k,
        totalOrders: 0,
        completedOrders: 0,
        revenue: 0,
        grossValue: 0,
      };
      entry.totalOrders += 1;
      entry.grossValue += o.subtotal;
      if (o.status === "Delivered") {
        entry.completedOrders += 1;
        entry.revenue += o.subtotal;
      }
      monthMap.set(k, entry);
    }

    const monthlySeries = Array.from(monthMap.values())
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
      .slice(0, 12);

    const maxDailyRev = Math.max(1, ...dailySeries.map((d) => Math.max(d.revenue, d.grossValue)));
    const maxMonthlyRev = Math.max(1, ...monthlySeries.map((m) => Math.max(m.revenue, m.grossValue)));

    return {
      todayOrdersCount: todayOrders.length,
      todayCompletedCount: todayDelivered.length,
      todayRevenue,
      todayGrossOrdersValue,
      monthOrdersCount: monthOrders.length,
      monthCompletedCount: monthDelivered.length,
      monthRevenue,
      monthGrossOrdersValue,
      totalRevenue,
      deliveredCount: delivered.length,
      dailySeries,
      monthlySeries,
      maxDailyRev,
      maxMonthlyRev,
    };
  }, [analyticsOrders]);

  // Quick KPI metrics always bound to active shop for top header cards
  const activeShopStats = useMemo(() => {
    const now = new Date();
    const todayKey = toDayKey(now);
    const monthKey = toMonthKey(now);
    const nonCancelled = orders.filter((o) => !isCancelledStatus(o.status));
    const delivered = orders.filter((o) => o.status === "Delivered");
    const todayOrders = nonCancelled.filter((o) => toDayKey(o.createdAt) === todayKey).length;
    const todayRev = delivered
      .filter((o) => toDayKey(o.updatedAt || o.createdAt) === todayKey)
      .reduce((s, o) => s + o.subtotal, 0);
    const monthOrders = nonCancelled.filter((o) => toMonthKey(o.createdAt) === monthKey).length;
    const monthRev = delivered
      .filter((o) => toMonthKey(o.updatedAt || o.createdAt) === monthKey)
      .reduce((s, o) => s + o.subtotal, 0);
    return { todayOrders, todayRev, monthOrders, monthRev };
  }, [orders]);

  const totalPenaltiesAmount = penalties
    .filter((p) => p.status === "applied" || p.status === "settled")
    .reduce((sum, p) => sum + p.amount, 0);

  // Handlers
  const openNewProductModal = () => {
    setEditingProduct(null);
    setPName("");
    setPBrand(supplier.shopName);
    setPCategory(categories[0]?.id || "cat-1");
    setPShopId(supplier.id);
    setPPrice("");
    setPMrp("");
    setPUnit("1 unit");
    setPStock("25");
    setPDesc("");
    setPImages([]);
    setPImageUrlInput("");
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPBrand(prod.brand);
    setPCategory(prod.categoryId);
    setPShopId(prod.supplierId || supplier.id);
    setPPrice(String(prod.price));
    setPMrp(String(prod.mrp));
    setPUnit(prod.unit);
    setPStock(String(prod.availableStock));
    setPDesc(prod.description);
    setPImages(prod.imageUrls || []);
    setPImageUrlInput("");
    setProductModalOpen(true);
  };

  const handleImageFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 5)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxDim = 720;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
              setPImages((prev) => (prev.length < 5 ? [...prev, dataUrl] : prev));
            }
          };
          if (typeof reader.result === "string") img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
  };

  const handleAddImageUrl = () => {
    const trimmed = pImageUrlInput.trim();
    if (!trimmed) return;
    setPImages((prev) => (prev.length < 5 ? [...prev, trimmed] : prev));
    setPImageUrlInput("");
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProduct({
      id: editingProduct?.id,
      name: pName.trim(),
      brand: pBrand.trim() || supplier.shopName,
      categoryId: pCategory,
      price: Number(pPrice) || 50,
      mrp: Number(pMrp) || Number(pPrice) || 50,
      unit: pUnit.trim() || "1 unit",
      netQuantity: pUnit.trim() || "1 unit",
      availableStock: Number(pStock) || 10,
      description: pDesc.trim(),
      supplierId: pShopId || supplier.id,
      imageUrls:
        pImages.length > 0 ? pImages : [CURATED_IMAGE_GALLERY[0]?.url || ""],
      isActive: true,
      countryOfOrigin: "India",
    });
    setProductModalOpen(false);
  };

  const handleCreateShopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShopSaveError(null);
    const trimmed = newShopName.trim();
    if (!trimmed) {
      setShopSaveError("Please enter a shop name.");
      return;
    }
    if (ownedShops.some((s) => s.shopName.toLowerCase() === trimmed.toLowerCase())) {
      setShopSaveError("You already have a shop with that name.");
      return;
    }
    setShopSaving(true);
    try {
      const res = await onAddNewShop({
        userId: supplier.userId,
        parentSupplierId: supplier.id,
        shopName: trimmed,
        bannerUrl: CURATED_IMAGE_GALLERY[ownedShops.length % CURATED_IMAGE_GALLERY.length]?.url,
      });
      if (res.success && res.supplier) {
        onSelectShop(res.supplier.id);
        setNewShopName("");
        setAddShopModalOpen(false);
      } else {
        setShopSaveError(res.error || "Could not add shop.");
      }
    } catch {
      setShopSaveError("Could not add shop. Please try again.");
    } finally {
      setShopSaving(false);
    }
  };

  const openRemoveShopByName = (presetName = "") => {
    setRemoveShopError(null);
    setRemoveTargetName(presetName);
    setRemoveShopModalOpen(true);
  };

  const handleRemoveShopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRemoveShopError(null);
    const targetName = removeTargetName.trim();
    if (!targetName) {
      setRemoveShopError("Enter the exact shop name to remove.");
      return;
    }
    if (ownedShops.length <= 1) {
      setRemoveShopError("You need to keep at least one active shop on your account.");
      return;
    }
    const match = ownedShops.find(
      (s) => s.shopName.toLowerCase() === targetName.toLowerCase()
    );
    if (!match) {
      setRemoveShopError(`No shop named "${targetName}" was found in your account.`);
      return;
    }
    setShopRemoving(true);
    try {
      const res = await onDeleteShop(match.id);
      if (res.success) {
        setRemoveShopModalOpen(false);
        setRemoveTargetName("");
      } else {
        setRemoveShopError(res.error || "Could not remove shop.");
      }
    } catch {
      setRemoveShopError("Could not remove shop. Please try again.");
    } finally {
      setShopRemoving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-up">
      {/* My Shops Switcher Bar — Add or Remove by Shop Name */}
      <div className="p-4 rounded-2xl bg-white border border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 overflow-x-auto pb-1 lg:pb-0 scrollbar-none min-w-0">
          <div className="shrink-0 pr-1 border-r border-[#EEF0F4]">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#667085] block">
              My Shops ({ownedShops.length})
            </span>
            <span className="text-xs font-medium text-[#111A2E]">Select shop</span>
          </div>

          <div className="flex items-center gap-2">
            {ownedShops.map((shop) => {
              const isSelected = shop.id === supplier.id;
              return (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onSelectShop(shop.id)}
                  className={`px-3.5 py-2 rounded-xl border text-left transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                    isSelected
                      ? "bg-[#14284B] text-[#F6F7F9] border-[#14284B] shadow-xs"
                      : "bg-[#F6F7F9] text-[#111A2E] border-[#E4E7EC] hover:border-[#D4560F]"
                  }`}
                >
                  <Store
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? "text-[#FF8A3D]" : "text-[#14284B]"
                    }`}
                  />
                  <div>
                    <span className="text-xs font-semibold block leading-tight">
                      {shop.shopName}
                    </span>
                    <span
                      className={`text-[10px] ${
                        isSelected ? "text-[#FFC59A]" : "text-[#667085]"
                      }`}
                    >
                      {shop.isOpen ? "Online" : "Offline"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setShopSaveError(null);
              setNewShopName("");
              setAddShopModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#FF8A3D] hover:bg-[#C39B53] active:scale-95 text-[#111A2E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Shop</span>
          </button>

          {ownedShops.length > 1 && (
            <button
              type="button"
              onClick={() => openRemoveShopByName("")}
              className="px-3.5 py-2 rounded-lg bg-[#F6F7F9] hover:bg-rose-50 active:scale-95 text-rose-700 border border-[#E4E7EC] hover:border-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Shop</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Store Header */}
      <div className="p-5 rounded-2xl bg-white border border-[#E4E7EC] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] text-[#14284B] flex items-center justify-center shrink-0">
            <Store className="w-6 h-6 text-[#14284B]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-serif text-2xl font-semibold text-[#111A2E] truncate leading-tight">
              {supplier.shopName}
            </h1>
            <p className="text-xs text-[#667085] mt-1">
              Owner: <span className="text-[#111A2E] font-medium">{supplier.ownerName}</span> · {supplier.city} · {supplier.deliveryRadiusKm} km radius
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setActiveTab("catalog");
              openNewProductModal();
            }}
            className="px-4 py-2.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Plus className="w-4 h-4 text-[#FF8A3D]" />
            <span>Add Product</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleStoreStatus(!supplier.isOpen)}
            className={`px-3.5 py-2.5 rounded-lg border flex items-center gap-2 text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
              supplier.isOpen
                ? "bg-[#F6F7F9] text-[#14284B] border-[#14284B]/30 hover:bg-[#EEF0F4]"
                : "bg-[#EEF1F5] text-[#475467] border-[#E4E7EC] hover:bg-[#E4E7EC]"
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{supplier.isOpen ? "Open for Orders" : "Store Offline"}</span>
          </button>
        </div>
      </div>

      {/* Live Daily & Monthly Revenue Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E4E7EC]">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#667085] block">
            Today
          </span>
          <span className="text-xl sm:text-2xl font-bold text-[#111A2E] font-mono tabular-nums block mt-1">
            ₹{activeShopStats.todayRev}
          </span>
          <span className="text-[11px] text-[#14284B] font-medium mt-0.5 block tabular-nums">
            {activeShopStats.todayOrders} {activeShopStats.todayOrders === 1 ? "order" : "orders"} today
          </span>
        </div>

        <div className="p-4 rounded-xl bg-[#14284B] text-[#F6F7F9] border border-[#14284B]">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#FFC59A] block">
            This Month
          </span>
          <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums block mt-1">
            ₹{activeShopStats.monthRev}
          </span>
          <span className="text-[11px] text-[#DDE1E8] mt-0.5 block tabular-nums">
            {activeShopStats.monthOrders} {activeShopStats.monthOrders === 1 ? "order" : "orders"} this month
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E4E7EC]">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#667085] block">
            New / Active
          </span>
          <span className="text-xl sm:text-2xl font-bold text-[#111A2E] font-mono tabular-nums block mt-1">
            {newOrders.length} / {activeTrackingOrders.length}
          </span>
          <span className="text-[11px] text-[#667085] mt-0.5 block tabular-nums">
            {completedOrders.length} completed total
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E4E7EC]">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#667085] block">
            Listed Products
          </span>
          <span className="text-xl sm:text-2xl font-bold text-[#111A2E] font-mono tabular-nums block mt-1">
            {products.filter((p) => p.isActive).length}
            <span className="text-sm font-normal text-[#667085]"> / {products.length}</span>
          </span>
          <span className="text-[11px] text-[#667085] mt-0.5 block">
            Active in storefront
          </span>
        </div>
      </div>

      {/* Portal Tabs */}
      <div className="flex border-b border-[#E4E7EC] gap-1.5 overflow-x-auto scrollbar-none pb-px text-xs font-semibold">
        {[
          { id: "orders" as const, label: "Orders & Tracking", icon: Truck, badge: newOrders.length },
          {
            id: "notifications" as const,
            label: "Notifications",
            icon: Bell,
            badge: newOrders.length + completedOrders.length,
          },
          { id: "catalog" as const, label: `Products (${products.length})`, icon: Package },
          { id: "shops" as const, label: `Shops (${ownedShops.length})`, icon: Store },
          { id: "revenue" as const, label: "Revenue & Reports", icon: BarChart3 },
          { id: "penalties" as const, label: `Penalties (${penalties.length})`, icon: Scale },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? "border-[#D4560F] text-[#14284B]"
                  : "border-transparent text-[#667085] hover:text-[#111A2E]"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-[#14284B]" : "text-[#98A2B3]"}`} />
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  key={`${tab.id}-${tab.badge}`}
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums animate-pop ${
                    tab.id === "orders" && active
                      ? "bg-[#14284B] text-[#FF8A3D]"
                      : tab.id === "orders"
                      ? "bg-rose-600 text-white"
                      : "bg-[#EEF0F4] text-[#14284B]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ORDERS & TRACKING */}
      {activeTab === "orders" && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 bg-[#EEF0F4] rounded-xl border border-[#E4E7EC]">
              {[
                { id: "all" as const, label: `All (${orders.length})` },
                { id: "new" as const, label: `New (${newOrders.length})` },
                { id: "active" as const, label: `Tracking (${activeTrackingOrders.length})` },
                { id: "completed" as const, label: `Completed (${completedOrders.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrdersFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    ordersFilter === f.id
                      ? "bg-white text-[#14284B] shadow-2xs"
                      : "text-[#475467] hover:text-[#111A2E]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrdersList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#E4E7EC] space-y-2">
              <Truck className="w-9 h-9 text-[#C3C9D4] mx-auto" />
              <h3 className="font-serif text-lg font-semibold text-[#111A2E]">No orders in this view</h3>
              <p className="text-xs text-[#667085]">
                New customer checkouts for {supplier.shopName} will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrdersList.map((ord) => {
                const isNew = ord.status === "Awaiting Supplier Acceptance";
                const isDelivered = ord.status === "Delivered";
                const isCancelled = isCancelledStatus(ord.status);
                const stepIdx = getStepIndex(ord.status);

                return (
                  <div
                    key={ord.id}
                    className={`p-5 rounded-2xl border bg-white space-y-4 transition-colors ${
                      isNew
                        ? "border-[#D4560F] bg-[#F6F7F9]/40"
                        : "border-[#E4E7EC] hover:border-[#D4560F]/60"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#EEF0F4] pb-3.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-sm text-[#111A2E]">
                            #{ord.orderNumber}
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
                            {ord.status}
                          </span>
                          <span aria-hidden="true" className="text-[#C3C9D4]">·</span>
                          <span className="text-[#667085] tabular-nums">
                            {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}{" "}
                            {new Date(ord.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-[#475467]">
                          <strong className="text-[#111A2E] font-semibold">{ord.customerName}</strong> ·{" "}
                          {ord.customerPhone} · {ord.deliveryAddress.addressLine1}
                        </p>
                        {ord.items && ord.items.length > 0 && (
                          <p className="text-[11px] text-[#667085]">
                            {ord.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}
                          </p>
                        )}
                        {ord.deliveryPartnerName && (
                          <p className="text-[11px] text-[#14284B] font-medium">
                            Rider: {ord.deliveryPartnerName}
                            {ord.deliveryPartnerVehicle ? ` · ${ord.deliveryPartnerVehicle}` : ""}
                          </p>
                        )}
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <span className="font-mono font-bold text-base text-[#111A2E] tabular-nums block">
                          ₹{ord.subtotal}
                        </span>
                        <span className="text-[11px] text-[#667085]">
                          Prepaid · Total ₹{ord.totalAmount}
                        </span>
                      </div>
                    </div>

                    {/* Visual Order Progress Tracker */}
                    {!isCancelled && (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-0.5">
                        {TRACKING_STEPS.map((step, idx) => {
                          const done = stepIdx >= idx;
                          const current = stepIdx === idx;
                          return (
                            <div key={step.label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  done ? "bg-[#14284B]" : "bg-[#EEF0F4]"
                                }`}
                              />
                              <span
                                className={`text-[10px] block truncate ${
                                  current
                                    ? "font-bold text-[#14284B]"
                                    : done
                                    ? "font-medium text-[#475467]"
                                    : "text-[#98A2B3]"
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isNew && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOrderAction(ord.id, "accept")}
                              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#FF8A3D]" />
                              <span>Accept Order</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTargetOrderId(ord.id);
                                setCancelActionType("reject_before_accept");
                                setCancelReasonText("");
                                setCancelModalOpen(true);
                              }}
                              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {ord.status === "Supplier Accepted" && (
                          <button
                            type="button"
                            onClick={() => onOrderAction(ord.id, "prepare")}
                            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#FF8A3D] hover:bg-[#C39B53] active:scale-95 text-[#111A2E] cursor-pointer transition-all"
                          >
                            Start Preparing
                          </button>
                        )}

                        {ord.status === "Preparing" && (
                          <button
                            type="button"
                            onClick={() => onOrderAction(ord.id, "pack")}
                            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] cursor-pointer transition-all"
                          >
                            Mark as Packed
                          </button>
                        )}

                        {ord.status === "Packed" && (
                          <span className="text-xs font-medium text-[#14284B] flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            Ready for rider pickup
                          </span>
                        )}

                        {isDelivered && (
                          <span className="text-xs font-semibold text-[#14284B] flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Completed & revenue credited
                          </span>
                        )}
                      </div>

                      {!isNew &&
                        !isDelivered &&
                        !isCancelled &&
                        !["Picked Up", "Out for Delivery"].includes(ord.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetOrderId(ord.id);
                              setCancelActionType("cancel_after_accept");
                              setCancelReasonText("");
                              setCancelModalOpen(true);
                            }}
                            className="text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
                          >
                            Cancel Order (₹20 Penalty)
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NOTIFICATIONS (CLASSIFIED: NEW ORDERS & COMPLETED ORDERS) */}
      {activeTab === "notifications" && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                Order Notifications
              </h2>
              <p className="text-xs text-[#667085]">
                Classified by New Orders awaiting confirmation and Completed Orders delivered
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-[#EEF0F4] rounded-xl border border-[#E4E7EC] self-start">
              {[
                {
                  id: "all" as const,
                  label: `All (${newOrders.length + completedOrders.length})`,
                },
                { id: "new" as const, label: `New Orders (${newOrders.length})` },
                { id: "completed" as const, label: `Completed Orders (${completedOrders.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNotifFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    notifFilter === tab.id
                      ? "bg-white text-[#14284B] shadow-2xs"
                      : "text-[#475467] hover:text-[#111A2E]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {notificationsList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#E4E7EC] space-y-2">
              <Bell className="w-9 h-9 text-[#C3C9D4] mx-auto" />
              <h3 className="font-serif text-lg font-semibold text-[#111A2E]">
                No notifications here yet
              </h3>
              <p className="text-xs text-[#667085]">
                New order alerts and completed order receipts will appear here as they happen.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {notificationsList.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    n.type === "new"
                      ? "border-[#D4560F]/70 bg-[#F6F7F9]/50"
                      : "border-[#E4E7EC]"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        n.type === "new"
                          ? "bg-[#FF8A3D]/25 text-[#8B651D]"
                          : "bg-[#14284B]/10 text-[#14284B]"
                      }`}
                    >
                      {n.type === "new" ? (
                        <Bell className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            n.type === "new" ? "text-[#9A6F1D]" : "text-[#14284B]"
                          }`}
                        >
                          {n.type === "new" ? "New Order" : "Completed Order"}
                        </span>
                        <span aria-hidden="true" className="text-[#C3C9D4]">·</span>
                        <span className="text-[11px] text-[#667085] tabular-nums">
                          {new Date(n.timestamp).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          at{" "}
                          {new Date(n.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111A2E] mt-0.5 truncate">
                        {n.title}
                      </p>
                      <p className="text-xs text-[#475467] truncate">{n.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {n.type === "new" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onOrderAction(n.order.id, "accept")}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] cursor-pointer transition-all"
                        >
                          Accept Order
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOrdersFilter("new");
                            setActiveTab("orders");
                          }}
                          className="px-3 py-2 rounded-lg text-xs font-medium bg-[#F6F7F9] border border-[#E4E7EC] text-[#111A2E] hover:bg-[#EEF0F4] cursor-pointer"
                        >
                          Track
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab("revenue")}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F6F7F9] border border-[#E4E7EC] text-[#14284B] hover:bg-[#EEF0F4] cursor-pointer"
                      >
                        View Revenue
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRODUCT CATALOG & STOCK */}
      {activeTab === "catalog" && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                {supplier.shopName} Inventory
              </h2>
              <p className="text-xs text-[#667085]">
                Add products, update prices, and adjust live stock counts
              </p>
            </div>
            <button
              type="button"
              onClick={openNewProductModal}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-all"
            >
              <Plus className="w-4 h-4 text-[#FF8A3D]" />
              <span>Add Product to {supplier.shopName}</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden">
            {products.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <Package className="w-9 h-9 text-[#C3C9D4] mx-auto" />
                <h3 className="font-serif text-lg font-semibold text-[#111A2E]">
                  No products in {supplier.shopName} yet
                </h3>
                <p className="text-xs text-[#667085] max-w-xs mx-auto">
                  Add your first product to make it immediately available for customers to buy.
                </p>
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="px-5 py-2.5 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold cursor-pointer"
                >
                  Add First Product
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3.5">Product</th>
                      <th className="p-3.5">Category</th>
                      <th className="p-3.5">Price / MRP</th>
                      <th className="p-3.5">Stock</th>
                      <th className="p-3.5">Availability</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {products.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#F6F7F9]/60 transition-colors">
                        <td className="p-3.5">
                          <div className="flex items-center gap-3">
                            <ProductThumb src={prod.imageUrls[0]} alt={prod.name} />
                            <div className="min-w-0">
                              <span className="font-semibold text-[#111A2E] block truncate">
                                {prod.name}
                              </span>
                              <span className="text-[11px] text-[#667085]">
                                {prod.unit} · {prod.brand}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 text-[#475467]">
                          {categories.find((c) => c.id === prod.categoryId)?.name || prod.categoryId}
                        </td>
                        <td className="p-3.5 font-mono tabular-nums">
                          <span className="font-bold text-[#111A2E]">₹{prod.price}</span>
                          {prod.mrp > prod.price && (
                            <span className="text-[10px] text-[#98A2B3] line-through ml-1.5">
                              ₹{prod.mrp}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            min="0"
                            value={prod.availableStock}
                            onChange={(e) =>
                              onToggleStock(prod.id, prod.isActive, Number(e.target.value))
                            }
                            className="w-16 px-2 py-1 rounded-md border border-[#E4E7EC] font-mono text-xs tabular-nums focus:outline-none focus:border-[#14284B]"
                          />
                        </td>
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              onToggleStock(prod.id, !prod.isActive, prod.availableStock)
                            }
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                              prod.isActive && prod.availableStock > 0
                                ? "bg-[#14284B]/10 text-[#14284B]"
                                : "bg-[#EEF0F4] text-[#475467]"
                            }`}
                          >
                            {prod.isActive && prod.availableStock > 0 ? "In Stock" : "Paused"}
                          </button>
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(prod)}
                              className="p-1.5 rounded-lg text-[#475467] hover:text-[#14284B] hover:bg-[#EEF0F4] cursor-pointer"
                              title="Edit Product"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(prod.id)}
                              className="p-1.5 rounded-lg text-[#475467] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MY SHOPS (ADD & REMOVE BY SHOP NAME) */}
      {activeTab === "shops" && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                Manage Your Shops ({ownedShops.length})
              </h2>
              <p className="text-xs text-[#667085]">
                Add a new shop or remove an existing one using just the shop name
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShopSaveError(null);
                  setNewShopName("");
                  setAddShopModalOpen(true);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-4 h-4 text-[#FF8A3D]" />
                <span>Add New Shop</span>
              </button>
              {ownedShops.length > 1 && (
                <button
                  type="button"
                  onClick={() => openRemoveShopByName("")}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-[#E4E7EC] hover:border-rose-200 cursor-pointer"
                >
                  Remove by Name
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ownedShops.map((shop) => {
              const isSelected = shop.id === supplier.id;
              const shopProdCount = allProducts.filter((p) => p.supplierId === shop.id).length;
              const shopOrders = allOrders.filter((o) => o.supplierId === shop.id);
              const shopRev = shopOrders
                .filter((o) => o.status === "Delivered")
                .reduce((s, o) => s + o.subtotal, 0);

              return (
                <div
                  key={shop.id}
                  className={`rounded-2xl border bg-white overflow-hidden flex flex-col justify-between transition-all ${
                    isSelected
                      ? "border-[#14284B] ring-1 ring-[#14284B]/20"
                      : "border-[#E4E7EC] hover:border-[#D4560F]"
                  }`}
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-serif text-lg font-semibold text-[#111A2E] truncate">
                          {shop.shopName}
                        </h3>
                        <p className="text-xs text-[#667085] truncate">
                          {shop.city} · {shop.isOpen ? "Open" : "Offline"}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-[#14284B] shrink-0">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EEF0F4] text-center">
                      <div>
                        <span className="font-mono font-bold text-sm text-[#111A2E] tabular-nums block">
                          {shopProdCount}
                        </span>
                        <span className="text-[10px] text-[#667085]">Products</span>
                      </div>
                      <div>
                        <span className="font-mono font-bold text-sm text-[#111A2E] tabular-nums block">
                          {shopOrders.length}
                        </span>
                        <span className="text-[10px] text-[#667085]">Orders</span>
                      </div>
                      <div>
                        <span className="font-mono font-bold text-sm text-[#14284B] tabular-nums block">
                          ₹{shopRev}
                        </span>
                        <span className="text-[10px] text-[#667085]">Revenue</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectShop(shop.id)}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#14284B] text-[#F6F7F9]"
                          : "bg-[#F6F7F9] hover:bg-[#EEF0F4] text-[#111A2E] border border-[#E4E7EC]"
                      }`}
                    >
                      {isSelected ? "Managing" : "Manage Shop"}
                    </button>
                    {ownedShops.length > 1 && (
                      <button
                        type="button"
                        onClick={() => openRemoveShopByName(shop.shopName)}
                        className="px-3 py-2 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                        title={`Remove ${shop.shopName}`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: REVENUE & REPORTS (PER DAY & PER MONTH) */}
      {activeTab === "revenue" && (
        <div className="space-y-6 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                Daily & Monthly Revenue Report
              </h2>
              <p className="text-xs text-[#667085]">
                Orders received and revenue earned per day and per month
              </p>
            </div>

            {ownedShops.length > 1 && (
              <div className="inline-flex items-center p-1 bg-[#EEF0F4] rounded-xl border border-[#E4E7EC] self-start">
                <button
                  type="button"
                  onClick={() => setRevenueScope("active")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    revenueScope === "active"
                      ? "bg-white text-[#14284B] shadow-2xs"
                      : "text-[#475467]"
                  }`}
                >
                  {supplier.shopName}
                </button>
                <button
                  type="button"
                  onClick={() => setRevenueScope("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    revenueScope === "all"
                      ? "bg-white text-[#14284B] shadow-2xs"
                      : "text-[#475467]"
                  }`}
                >
                  All Shops ({ownedShops.length})
                </button>
              </div>
            )}
          </div>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white border border-[#E4E7EC] space-y-1">
              <div className="flex items-center justify-between text-xs text-[#667085]">
                <span>Today&apos;s Revenue</span>
                <Calendar className="w-3.5 h-3.5 text-[#14284B]" />
              </div>
              <span className="text-2xl font-bold text-[#111A2E] font-mono tabular-nums block">
                ₹{analytics.todayRevenue}
              </span>
              <span className="text-[11px] text-[#14284B] font-medium block tabular-nums">
                {analytics.todayOrdersCount} orders · {analytics.todayCompletedCount} delivered
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#14284B] text-[#F6F7F9] border border-[#14284B] space-y-1">
              <div className="flex items-center justify-between text-xs text-[#FFC59A]">
                <span>This Month&apos;s Revenue</span>
                <TrendingUp className="w-3.5 h-3.5 text-[#FF8A3D]" />
              </div>
              <span className="text-2xl font-bold font-mono tabular-nums block">
                ₹{analytics.monthRevenue}
              </span>
              <span className="text-[11px] text-[#DDE1E8] block tabular-nums">
                {analytics.monthOrdersCount} orders · {analytics.monthCompletedCount} delivered
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E4E7EC] space-y-1">
              <span className="text-xs text-[#667085] block">All-Time Completed Revenue</span>
              <span className="text-2xl font-bold text-[#111A2E] font-mono tabular-nums block">
                ₹{analytics.totalRevenue}
              </span>
              <span className="text-[11px] text-[#667085] block tabular-nums">
                {analytics.deliveredCount} completed orders
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-1">
              <span className="text-xs text-[#667085] block">Estimated Net Payout</span>
              <span className="text-2xl font-bold text-[#14284B] font-mono tabular-nums block">
                ₹{Math.max(0, analytics.totalRevenue - totalPenaltiesAmount)}
              </span>
              <span className="text-[11px] text-rose-700 block tabular-nums">
                Penalties deducted: ₹{totalPenaltiesAmount}
              </span>
            </div>
          </div>

          {/* Daily & Monthly Breakdown Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Per Day Breakdown */}
            <div className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden">
              <div className="p-4 border-b border-[#EEF0F4] flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111A2E]">
                  Orders & Revenue Per Day
                </h3>
                <span className="text-[11px] text-[#667085]">Recent days</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#EEF0F4] text-[#667085] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Day</th>
                      <th className="p-3 text-right">Orders</th>
                      <th className="p-3 text-right">Completed</th>
                      <th className="p-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {analytics.dailySeries.map((day) => {
                      const pct = Math.round((day.revenue / analytics.maxDailyRev) * 100);
                      return (
                        <tr key={day.dayKey} className="hover:bg-[#F6F7F9]/60">
                          <td className="p-3 font-medium text-[#111A2E]">
                            <div className="flex flex-col gap-1">
                              <span>{formatDayLabel(day.dayKey)}</span>
                              <div className="w-24 h-1 rounded-full bg-[#EEF0F4] overflow-hidden">
                                <div
                                  className="h-full bg-[#14284B] rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono tabular-nums text-[#475467]">
                            {day.totalOrders}
                          </td>
                          <td className="p-3 text-right font-mono tabular-nums text-[#475467]">
                            {day.completedOrders}
                          </td>
                          <td className="p-3 text-right font-mono font-bold tabular-nums text-[#14284B]">
                            ₹{day.revenue}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per Month Breakdown */}
            <div className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden">
              <div className="p-4 border-b border-[#EEF0F4] flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111A2E]">
                  Orders & Revenue Per Month
                </h3>
                <span className="text-[11px] text-[#667085]">Monthly summary</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#EEF0F4] text-[#667085] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Month</th>
                      <th className="p-3 text-right">Orders</th>
                      <th className="p-3 text-right">Completed</th>
                      <th className="p-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {analytics.monthlySeries.map((month) => {
                      const pct = Math.round((month.revenue / analytics.maxMonthlyRev) * 100);
                      return (
                        <tr key={month.monthKey} className="hover:bg-[#F6F7F9]/60">
                          <td className="p-3 font-medium text-[#111A2E]">
                            <div className="flex flex-col gap-1">
                              <span>{formatMonthLabel(month.monthKey)}</span>
                              <div className="w-28 h-1 rounded-full bg-[#EEF0F4] overflow-hidden">
                                <div
                                  className="h-full bg-[#D4560F] rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-right font-mono tabular-nums text-[#475467]">
                            {month.totalOrders}
                          </td>
                          <td className="p-3 text-right font-mono tabular-nums text-[#475467]">
                            {month.completedOrders}
                          </td>
                          <td className="p-3 text-right font-mono font-bold tabular-nums text-[#14284B]">
                            ₹{month.revenue}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Order-by-Order Statement */}
          <div className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden">
            <div className="p-4 border-b border-[#EEF0F4] flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111A2E]">
                Completed Order Revenue Statement
              </h3>
              <span className="text-[11px] text-[#667085]">
                100% of product subtotal goes to your shop
              </span>
            </div>
            {analyticsOrders.filter((o) => o.status === "Delivered").length === 0 ? (
              <div className="p-8 text-center text-[#667085] text-xs">
                No completed orders yet. Delivered order revenue will be listed here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#EEF0F4] text-[#667085] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3.5">Order #</th>
                      <th className="p-3.5">Date</th>
                      <th className="p-3.5">Customer</th>
                      <th className="p-3.5">Items</th>
                      <th className="p-3.5 text-right">Shop Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {analyticsOrders
                      .filter((o) => o.status === "Delivered")
                      .map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#F6F7F9]/60">
                          <td className="p-3.5 font-mono font-bold text-[#111A2E]">
                            #{ord.orderNumber}
                          </td>
                          <td className="p-3.5 text-[#667085] tabular-nums">
                            {new Date(ord.updatedAt || ord.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                          <td className="p-3.5 text-[#475467]">{ord.customerName}</td>
                          <td className="p-3.5 text-[#475467]">
                            {ord.items && ord.items.length > 0
                              ? ord.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")
                              : "Completed Basket"}
                          </td>
                          <td className="p-3.5 text-right font-mono font-bold text-[#14284B] tabular-nums">
                            ₹{ord.subtotal}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: PENALTY LEDGER */}
      {activeTab === "penalties" && (
        <div className="space-y-4 animate-fade-up">
          <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-[#E4E7EC] text-xs text-[#475467] space-y-1">
            <h3 className="font-semibold flex items-center gap-1.5 text-sm text-[#111A2E]">
              <Scale className="w-4 h-4 text-[#D4560F]" />
              Cancellation Penalty Policy (₹20 Deductions)
            </h3>
            <p className="leading-relaxed">
              Rejecting before acceptance incurs zero penalty. Cancelling after accepting an order carries a ₹20 deduction, which you may dispute within 7 days.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E4E7EC] overflow-hidden">
            <div className="p-4 border-b border-[#EEF0F4] flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#111A2E] uppercase tracking-wider">
                Penalty Ledger ({penalties.length})
              </h3>
              <span className="text-xs font-bold text-rose-700 font-mono tabular-nums">
                Total: ₹{totalPenaltiesAmount}
              </span>
            </div>

            {penalties.length === 0 ? (
              <div className="p-8 text-center text-[#667085] text-xs">
                No cancellation penalties on record for {supplier.shopName}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#EEF0F4] text-[#667085] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Order Ref</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Reason</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {penalties.map((pen) => (
                      <tr key={pen.id} className="hover:bg-[#F6F7F9]/60">
                        <td className="p-3 font-mono font-bold text-[#111A2E]">
                          #{pen.orderNumber}
                        </td>
                        <td className="p-3 text-[#667085]">
                          {new Date(pen.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-3 text-[#475467] max-w-xs">{pen.reason}</td>
                        <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                          ₹{pen.amount}
                        </td>
                        <td className="p-3 capitalize font-medium text-[#475467]">{pen.status}</td>
                        <td className="p-3 text-right">
                          {pen.status === "applied" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPenaltyId(pen.id);
                                setDisputeReason("");
                                setDisputeModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#14284B] bg-[#F6F7F9] hover:bg-[#EEF0F4] border border-[#E4E7EC] cursor-pointer"
                            >
                              Dispute
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#667085] italic">
                              {pen.status === "disputed" ? "Under review" : "Resolved"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD NEW SHOP (JUST SHOP NAME) */}
      {addShopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101B33]/70 backdrop-blur-xs animate-backdrop-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-[#E4E7EC] animate-modal-in">
            <div className="p-4 sm:p-5 bg-[#14284B] text-[#F6F7F9] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-semibold leading-tight">Add New Shop</h3>
                <p className="text-[11px] text-[#FFC59A]/90">Just enter your shop name</p>
              </div>
              <button
                type="button"
                onClick={() => setAddShopModalOpen(false)}
                className="text-[#F6F7F9]/70 hover:text-white p-1 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateShopSubmit} className="p-5 space-y-4 text-xs">
              {shopSaveError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                  {shopSaveError}
                </div>
              )}

              <div>
                <label className="block text-[#111A2E] font-semibold mb-1.5">Shop Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                  placeholder="e.g. FreshBasket Jubilee Hills"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E7EC] bg-[#F6F7F9] focus:outline-none focus:border-[#14284B]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAddShopModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg bg-[#F6F7F9] hover:bg-[#EEF0F4] text-[#475467] font-medium border border-[#E4E7EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shopSaving}
                  className="flex-1 py-2.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] active:scale-95 text-[#F6F7F9] font-semibold cursor-pointer transition-all disabled:opacity-60"
                >
                  {shopSaving ? "Adding..." : "Add Shop"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REMOVE SHOP (BY SHOP NAME) */}
      {removeShopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101B33]/70 backdrop-blur-xs animate-backdrop-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-[#E4E7EC] animate-modal-in">
            <div className="p-4 sm:p-5 bg-rose-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-semibold leading-tight">Remove Shop</h3>
                <p className="text-[11px] text-rose-200">Enter the shop name to remove</p>
              </div>
              <button
                type="button"
                onClick={() => setRemoveShopModalOpen(false)}
                className="text-white/70 hover:text-white p-1 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRemoveShopSubmit} className="p-5 space-y-4 text-xs">
              {removeShopError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                  {removeShopError}
                </div>
              )}

              <div>
                <label className="block text-[#111A2E] font-semibold mb-1.5">
                  Shop Name to Remove *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  list="owned-shop-names"
                  value={removeTargetName}
                  onChange={(e) => setRemoveTargetName(e.target.value)}
                  placeholder="Type exact shop name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E7EC] bg-[#F6F7F9] focus:outline-none focus:border-rose-600"
                />
                <datalist id="owned-shop-names">
                  {ownedShops.map((s) => (
                    <option key={s.id} value={s.shopName} />
                  ))}
                </datalist>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ownedShops.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setRemoveTargetName(s.shopName)}
                    className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                      removeTargetName.toLowerCase() === s.shopName.toLowerCase()
                        ? "bg-rose-50 border-rose-300 text-rose-800 font-semibold"
                        : "bg-[#F6F7F9] border-[#E4E7EC] text-[#475467] hover:border-rose-300"
                    }`}
                  >
                    {s.shopName}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRemoveShopModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg bg-[#F6F7F9] hover:bg-[#EEF0F4] text-[#475467] font-medium border border-[#E4E7EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shopRemoving}
                  className="flex-1 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-semibold cursor-pointer transition-all disabled:opacity-60"
                >
                  {shopRemoving ? "Removing..." : "Remove Shop"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT PRODUCT */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101B33]/70 backdrop-blur-xs animate-backdrop-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-[#E4E7EC] max-h-[90vh] flex flex-col animate-modal-in">
            <div className="p-4 sm:p-5 bg-[#14284B] text-[#F6F7F9] flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold">
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="text-[#F6F7F9]/70 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div>
                <label className="block text-[#111A2E] font-medium mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Organic Alphonso Mangoes"
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">Shop *</label>
                  <select
                    value={pShopId}
                    onChange={(e) => setPShopId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white focus:outline-none focus:border-[#14284B]"
                  >
                    {ownedShops.map((shop) => (
                      <option key={shop.id} value={shop.id}>
                        {shop.shopName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">Category *</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white focus:outline-none focus:border-[#14284B]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">Brand</label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] font-mono tabular-nums focus:outline-none focus:border-[#14284B]"
                  />
                </div>
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pMrp}
                    onChange={(e) => setPMrp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] font-mono tabular-nums focus:outline-none focus:border-[#14284B]"
                  />
                </div>
                <div>
                  <label className="block text-[#111A2E] font-medium mb-1">Stock *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] font-mono tabular-nums focus:outline-none focus:border-[#14284B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#111A2E] font-medium mb-1">Unit / Net Wt *</label>
                <input
                  type="text"
                  required
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  placeholder="e.g. 1 kg, 500 ml, 1 pack"
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
                />
              </div>

              <div>
                <label className="block text-[#111A2E] font-medium mb-1">
                  Product Photos (Upload or paste URL)
                </label>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2 items-center">
                    <label className="px-3 py-2 rounded-lg border border-dashed border-[#14284B]/40 bg-[#F6F7F9] hover:bg-[#EEF0F4] text-[#14284B] font-semibold flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      <span>Upload Photo(s)</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleImageFiles(e.target.files)}
                      />
                    </label>
                    <div className="flex-1 flex gap-1.5 min-w-[200px]">
                      <input
                        type="url"
                        value={pImageUrlInput}
                        onChange={(e) => setPImageUrlInput(e.target.value)}
                        placeholder="Or paste https://... image URL"
                        className="flex-1 px-2.5 py-2 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        className="px-3 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {pImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {pImages.map((imgUrl, idx) => (
                        <div
                          key={`${idx}-${imgUrl.slice(0, 24)}`}
                          className="relative w-16 h-16 rounded-lg border border-[#E4E7EC] overflow-hidden bg-[#F6F7F9]"
                        >
                          <img
                            src={imgUrl}
                            alt={`Product ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#111A2E]/80 text-white flex items-center justify-center cursor-pointer"
                            title="Remove image"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[#111A2E] font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Quality details, storage instructions, pack contents..."
                  className="w-full p-2.5 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg text-[#475467] bg-[#F6F7F9] hover:bg-[#EEF0F4] border border-[#E4E7EC] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg text-[#F6F7F9] font-semibold bg-[#14284B] hover:bg-[#213B6B] active:scale-95 transition-all cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DISPUTE PENALTY */}
      {disputeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101B33]/70 backdrop-blur-xs animate-backdrop-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 text-xs border border-[#E4E7EC] animate-modal-in">
            <h3 className="font-serif text-lg font-semibold text-[#111A2E] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#D4560F]" />
              <span>Dispute ₹20 Penalty</span>
            </h3>
            <p className="text-[#475467] leading-relaxed">
              Explain why this cancellation occurred due to unforeseen circumstances.
            </p>
            <textarea
              rows={4}
              required
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="e.g. Customer provided unreachable address..."
              className="w-full p-3 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-[#14284B]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDisputeModalOpen(false)}
                className="flex-1 py-2 rounded-lg bg-[#F6F7F9] text-[#475467] border border-[#E4E7EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedPenaltyId && disputeReason.trim()) {
                    onDisputePenalty(selectedPenaltyId, disputeReason);
                    setDisputeModalOpen(false);
                  }
                }}
                className="flex-1 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] font-semibold cursor-pointer"
              >
                Submit Dispute
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REJECT / CANCEL ORDER */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101B33]/70 backdrop-blur-xs animate-backdrop-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-3.5 text-xs border border-[#E4E7EC] animate-modal-in">
            <div className="flex items-center gap-2 text-rose-700 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>
                {cancelActionType === "reject_before_accept"
                  ? "Reject Order Before Acceptance"
                  : "Cancel Accepted Order (₹20 Penalty)"}
              </span>
            </div>

            <p className="text-[#475467] leading-relaxed">
              {cancelActionType === "reject_before_accept"
                ? "The customer receives a full refund and zero penalty applies to your shop."
                : "Since this order was already accepted, cancelling now incurs a ₹20 deduction and refunds the customer."}
            </p>

            <div>
              <label className="block text-[#111A2E] font-medium mb-1">Reason *</label>
              <input
                type="text"
                required
                value={cancelReasonText}
                onChange={(e) => setCancelReasonText(e.target.value)}
                placeholder="e.g. Out of fresh stock"
                className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] focus:outline-none focus:border-rose-600"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="flex-1 py-2 rounded-lg bg-[#F6F7F9] text-[#475467] border border-[#E4E7EC] font-medium cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => {
                  if (targetOrderId) {
                    onOrderAction(
                      targetOrderId,
                      cancelActionType,
                      cancelReasonText || "Stock discrepancy"
                    );
                    setCancelModalOpen(false);
                  }
                }}
                className="flex-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
