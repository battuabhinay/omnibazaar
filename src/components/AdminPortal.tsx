import React, { useState } from "react";
import {
  ShieldCheck,
  TrendingUp,
  Store,
  Truck,
  ShoppingBag,
  Scale,
  FileCode,
  Layers,
  Edit,
  Trash2,
  Plus,
  LogOut,
  Image as ImageIcon,
  Package,
  Users,
  MapPin,
  Search,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  X,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { AdminEntityModal, type AdminEditTarget } from "./AdminEntityModal";
import * as api from "../lib/api";
import {
  getEffectiveRiderStatus,
  validateRiderDocuments,
  RIDER_REJECTION_PRESETS,
} from "../lib/riderVerification";
import type {
  DeliveryPartner,
  StorefrontConfig,
  RiderVerificationStatus,
} from "../types/marketplace";

interface AdminPortalProps {
  snapshot: api.AdminTablesSnapshot;
  onRefresh: () => Promise<void>;
  onExportSchema: () => void;
  onSignOut: () => void;
  onAuthFailure: () => void;
}

type AdminSectionId =
  | "overview"
  | "templates"
  | "categories"
  | "products"
  | "suppliers"
  | "orders"
  | "riders"
  | "users"
  | "serviceAreas"
  | "governance";

export const AdminPortal: React.FC<AdminPortalProps> = ({
  snapshot,
  onRefresh,
  onExportSchema,
  onSignOut,
  onAuthFailure,
}) => {
  const [activeTab, setActiveTab] = useState<AdminSectionId>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [editTarget, setEditTarget] = useState<AdminEditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    label: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [riderFilter, setRiderFilter] = useState<"all" | RiderVerificationStatus>("all");
  const [reviewRider, setReviewRider] = useState<DeliveryPartner | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [govDob, setGovDob] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [govChecking, setGovChecking] = useState(false);

  const {
    metrics,
    storefront,
    categories,
    products,
    suppliers,
    riders,
    orders,
    users,
    penalties,
    complaints,
    serviceAreas,
  } = snapshot;

  const notify = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const runProtected = async (fn: () => Promise<unknown>, successMsg: string) => {
    try {
      await fn();
      await onRefresh();
      notify(successMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Access Denied")) {
        onAuthFailure();
      } else {
        notify(msg || "Operation failed.");
      }
    }
  };

  const handleSaveModal = async (target: AdminEditTarget, form: any) => {
    await runProtected(async () => {
      switch (target.type) {
        case "storefront":
          await api.updateAdminStorefront(form as StorefrontConfig);
          break;
        case "heroSlide":
          await api.saveAdminHeroSlide({
            ...form,
            categoryId: form.categoryId || null,
            discountText: String(form.discountText || "").trim(),
          });
          break;
        case "category": {
          const subcategories = String(form.subcategoriesText || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          await api.saveAdminCategory({
            id: form.id,
            name: form.name,
            slug: form.slug,
            imageUrl: form.imageUrl,
            iconName: form.iconName,
            displayOrder: Number(form.displayOrder) || 1,
            isActive: Boolean(form.isActive),
            subcategories: subcategories.length > 0 ? subcategories : ["Daily Essentials"],
            bgColor: form.bgColor || undefined,
            textColor: form.textColor || undefined,
            borderColor: form.borderColor || undefined,
            buttonSize: form.buttonSize || "md",
            discountText: String(form.discountText || "").trim(),
            discountBgColor: form.discountBgColor || undefined,
          });
          break;
        }
        case "product":
          await api.saveAdminProduct({
            id: form.id,
            name: form.name,
            brand: form.brand,
            description: form.description,
            categoryId: form.categoryId,
            subcategoryId: form.subcategoryId || "",
            supplierId: form.supplierId,
            price: Number(form.price),
            mrp: Number(form.mrp),
            unit: form.unit,
            netQuantity: form.unit,
            availableStock: Number(form.availableStock),
            imageUrls: form.imageUrl ? [form.imageUrl] : [],
            isActive: Boolean(form.isActive),
            isApproved: Boolean(form.isApproved),
          });
          break;
        case "supplier":
          await api.saveAdminSupplier(form);
          break;
        case "order":
          await api.updateAdminOrder(form.id, {
            status: form.status,
            paymentStatus: form.paymentStatus,
            deliveryPartnerId: form.deliveryPartnerId || null,
            deliveryPartnerName: form.deliveryPartnerName,
            deliveryPartnerPhone: form.deliveryPartnerPhone,
            deliveryOtp: form.deliveryOtp,
            totalAmount: Number(form.totalAmount),
            deliveryNotes: form.deliveryNotes,
          });
          break;
        case "rider":
          await api.saveAdminRider(form);
          break;
        case "user":
          await api.saveAdminUser(form);
          break;
        case "penalty":
          await api.updateAdminPenalty(form.id, form);
          break;
        case "complaint":
          await api.updateComplaintStatus(form.id, form.status, form.resolutionNotes);
          break;
        case "serviceArea":
          await api.saveAdminServiceArea(form);
          break;
      }
    }, "Saved changes to database.");
  };

  const q = searchQuery.trim().toLowerCase();

  const pendingRidersCount = riders.filter((r) => getEffectiveRiderStatus(r) === "pending").length;
  const approvedRidersCount = riders.filter((r) => getEffectiveRiderStatus(r) === "approved").length;
  const rejectedRidersCount = riders.filter((r) => getEffectiveRiderStatus(r) === "rejected").length;

  const openRiderReview = (rider: DeliveryPartner) => {
    setReviewRider(rider);
    setReviewNotes(rider.verificationNotes || "");
    setReviewError(null);
    setGovDob("");
  };

  const handleRunGovCheck = async () => {
    if (!reviewRider) return;
    setReviewError(null);
    setGovChecking(true);
    try {
      const result = await api.runAdminRiderGovVerify(
        reviewRider.id,
        govDob.trim() || undefined
      );
      setReviewRider(result.rider);
      if (result.govVerification.overallStatus === "rejected") {
        setReviewNotes(result.govVerification.summary);
        notify(`${reviewRider.fullName} auto-rejected: issue found on verification check.`);
      } else if (result.govVerification.overallStatus === "approved") {
        setReviewNotes(result.govVerification.summary);
        notify(`${reviewRider.fullName} verified and auto-approved!`);
      } else {
        notify(
          result.govVerification.configured
            ? "Government check returned incomplete status — kept pending."
            : "Live government API not connected yet — verify via official links below."
        );
      }
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Access Denied")) {
        onAuthFailure();
      } else {
        setReviewError(msg || "Could not run government verification check.");
      }
    } finally {
      setGovChecking(false);
    }
  };

  const handleRiderDecision = async (decision: "approved" | "rejected" | "pending") => {
    if (!reviewRider) return;
    const trimmedNotes = reviewNotes.trim();
    if (decision === "rejected" && trimmedNotes.length < 5) {
      setReviewError("Please select or enter a clear rejection reason (at least 5 characters).");
      return;
    }
    setReviewError(null);
    setReviewSubmitting(true);
    try {
      await runProtected(
        () => api.verifyAdminRider(reviewRider.id, decision, trimmedNotes),
        decision === "approved"
          ? `${reviewRider.fullName} approved and can now go online.`
          : decision === "rejected"
          ? `${reviewRider.fullName} rejected with feedback.`
          : `${reviewRider.fullName} moved back to pending review.`
      );
      setReviewRider(null);
      setReviewNotes("");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const navItems: Array<{
    id: AdminSectionId;
    label: string;
    count?: number;
    badgeCount?: number;
    icon: React.ComponentType<any>;
  }> = [
    { id: "overview", label: "Overview", icon: TrendingUp },
    { id: "templates", label: "Templates & Images", count: storefront.heroSlides.length, icon: ImageIcon },
    { id: "categories", label: "Categories", count: categories.length, icon: Layers },
    { id: "products", label: "Products", count: products.length, icon: Package },
    { id: "suppliers", label: "Stores", count: suppliers.length, icon: Store },
    { id: "orders", label: "Orders", count: orders.length, icon: ShoppingBag },
    {
      id: "riders",
      label: "Riders",
      count: riders.length,
      badgeCount: pendingRidersCount > 0 ? pendingRidersCount : undefined,
      icon: Truck,
    },
    { id: "users", label: "Users", count: users.length, icon: Users },
    { id: "serviceAreas", label: "Service Areas", count: serviceAreas.length, icon: MapPin },
    { id: "governance", label: "Penalties & Support", count: penalties.length + complaints.length, icon: Scale },
  ];

  const getCategoryName = (id: string) => categories.find((c) => c.id === id)?.name || id;
  const getSupplierName = (id: string) => suppliers.find((s) => s.id === id)?.shopName || id;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111A2E] flex flex-col lg:flex-row">
      {/* Left Workspace Sidebar */}
      <aside className="lg:w-64 bg-[#14284B] text-[#F6F7F9] shrink-0 flex flex-col border-r border-[#082B21]">
        <div className="px-5 py-5 border-b border-white/10">
          <div className="inline-block bg-white rounded-xl px-3 py-2">
            <img src="/logo-full.png" alt="Omnibazaar" className="w-32 h-auto" />
          </div>
          <p className="text-[11px] text-[#FF8A3D] mt-0.5 font-medium">Owner Control Tower</p>
        </div>

        <nav className="flex lg:flex-col gap-1 p-3 overflow-x-auto lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSearchQuery("");
                }}
                className={`px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#F6F7F9] text-[#14284B] font-semibold"
                    : "text-[#DDE1E8] hover:bg-white/10"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-2">
                  {item.badgeCount !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-[#FF8A3D] text-[#14284B] font-mono text-[10px] font-bold tabular-nums">
                      {item.badgeCount} KYC
                    </span>
                  )}
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? "text-[#14284B]" : "text-[#FF8A3D]"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="bg-white border-b border-[#E4E7EC] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#667085]">
              Owner Console / <span className="text-[#111A2E] font-medium">{navItems.find((n) => n.id === activeTab)?.label}</span>
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#111A2E]">
              Full Marketplace & Database Control
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onExportSchema}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileCode className="w-4 h-4 text-[#FF8A3D]" />
                    <span>Export D1 SQL</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E4E7EC] bg-white hover:bg-[#F6F7F9] text-[#111A2E] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {statusNotice && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-medium flex items-center justify-between">
            <span>{statusNotice}</span>
            <button onClick={() => setStatusNotice(null)} className="text-[#FF8A3D] cursor-pointer">
              ✕
            </button>
          </div>
        )}

        <main className="p-6 space-y-6 flex-1">
          {/* Global Table Search (shown on table tabs) */}
          {activeTab !== "overview" && (
            <div className="relative max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter rows by name, phone, ID, or city..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4E7EC] bg-white text-xs text-[#111A2E] focus:outline-none focus:border-[#14284B]"
              />
            </div>
          )}

          {/* 1. OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: "Gross Sales (GMV)", val: `₹${metrics.totalGmv}`, note: "100% Prepaid" },
                  { label: "Platform Delivery Share", val: `₹${metrics.platformDeliveryRevenue}`, note: "₹10 / completed order" },
                  { label: "Rider Earnings Total", val: `₹${metrics.riderEarningsTotal}`, note: "₹10 / completed order" },
                  { label: "Supplier Penalties", val: `₹${metrics.penaltiesCollected}`, note: "₹20 post-accept cancel" },
                  { label: "Total Orders", val: String(metrics.totalOrders), note: `${metrics.activeOrders} active · ${metrics.completedOrders} delivered` },
                  { label: "Catalog Products", val: String(products.length), note: `${categories.length} departments` },
                  { label: "Partner Stores", val: String(suppliers.length), note: `${serviceAreas.length} delivery hubs` },
                  { label: "Registered Users", val: String(users.length), note: `${riders.length} delivery riders` },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-4 rounded-xl bg-white border border-[#E4E7EC]">
                    <span className="text-xs text-[#667085] block">{kpi.label}</span>
                    <span className="text-2xl font-bold font-mono tabular-nums text-[#111A2E] block mt-1">
                      {kpi.val}
                    </span>
                    <span className="text-[11px] text-[#14284B] font-medium mt-1 block">{kpi.note}</span>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-xl bg-white border border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                    Owner Full-Access Controls Active
                  </h2>
                  <p className="text-xs text-[#667085] mt-1">
                    Use the sidebar to edit homepage template images, categories, products, stores, riders, orders, users, service hubs, penalties, and support tickets. All changes sync directly to Cloudflare D1.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("templates")}
                  className="px-4 py-2 rounded-lg bg-[#FF8A3D] hover:bg-[#C39B53] text-[#111A2E] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Edit Templates & Images
                </button>
              </div>
            </div>
          )}

          {/* 2. TEMPLATES & IMAGES */}
          {activeTab === "templates" && (
            <div className="space-y-6">
              {/* Main Banner Section Editor */}
              <div className="p-5 rounded-xl bg-white border border-[#E4E7EC] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D4560F]">
                      Main Images Section
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                      Omni Bazaar Main Storefront Banner
                    </h2>
                    <p className="text-xs text-[#667085]">
                      {storefront.showMainBanner !== false ? "Visible on homepage" : "Hidden on homepage"} · Upload a new image from your device or change the URL anytime.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditTarget({ type: "storefront", data: storefront })}
                    className="px-4 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Main Banner</span>
                  </button>
                </div>
                {storefront.mainBannerImageUrl && (
                  <div className="w-full rounded-xl overflow-hidden border border-[#E4E7EC] bg-[#FAF8F4]">
                    <img
                      src={storefront.mainBannerImageUrl}
                      alt="Omni Bazaar Main Banner"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-64 object-contain mx-auto"
                    />
                  </div>
                )}
              </div>

              {/* Storefront Global Template Card */}
              <div className="p-5 rounded-xl bg-white border border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 rounded-lg overflow-hidden border border-[#E4E7EC] bg-[#F2F4F7] shrink-0">
                    <img
                      src={storefront.allEssentialsImageUrl}
                      alt="All Essentials Cover"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#D4560F]">
                      Global Storefront Template
                    </p>
                    <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                      {storefront.brandName} · "{storefront.deliveryPromiseText}"
                    </h2>
                    <p className="text-xs text-[#667085] mt-0.5">{storefront.footerBrandText}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "storefront", data: storefront })}
                  className="px-4 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Edit Global Template</span>
                </button>
              </div>

              {/* Hero Showcase Slides */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                    Hero Showcase Templates & Images ({storefront.heroSlides.length})
                  </h2>
                  <p className="text-xs text-[#667085]">
                    Slides rotate automatically on the customer home banner. Add, edit images/titles, reorder, or delete any slide.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      runProtected(() => api.resetAdminStorefront(), "Restored default hero showcase slides.")
                    }
                    className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white hover:bg-[#F6F7F9] text-xs font-semibold text-[#475467] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTarget({ type: "heroSlide", data: null })}
                    className="px-4 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Showcase Slide</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {storefront.heroSlides
                  .filter(
                    (s) =>
                      !q ||
                      s.title.toLowerCase().includes(q) ||
                      s.label.toLowerCase().includes(q) ||
                      s.eyebrow.toLowerCase().includes(q)
                  )
                  .map((slide) => (
                    <div
                      key={slide.id}
                      className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden flex flex-col"
                    >
                      <div className="aspect-video w-full relative overflow-hidden bg-[#111A2E]">
                        <img
                          src={slide.imageUrl}
                          alt={slide.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                        <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-[#FF8A3D]">
                          #{slide.displayOrder} · {slide.label} · {slide.isActive ? "Visible" : "Hidden"}
                        </span>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-[#667085]">{slide.eyebrow}</p>
                          <h3 className="font-semibold text-sm text-[#111A2E] mt-0.5 line-clamp-2">
                            {slide.title}
                          </h3>
                          <p className="text-xs text-[#667085] mt-1 line-clamp-2">{slide.subtitle}</p>
                        </div>
                        <div className="pt-3 border-t border-[#EEF0F4] flex items-center justify-between text-xs">
                          <span className="text-[#475467]">
                            Links to: <strong className="text-[#111A2E]">{slide.categoryId ? getCategoryName(slide.categoryId) : "All Essentials"}</strong>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditTarget({ type: "heroSlide", data: slide })}
                              className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                              title="Edit Slide"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  label: `hero slide "${slide.title}"`,
                                  onConfirm: () =>
                                    runProtected(
                                      () => api.deleteAdminHeroSlide(slide.id),
                                      "Hero slide deleted."
                                    ),
                                })
                              }
                              className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete Slide"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 3. CATEGORIES */}
          {activeTab === "categories" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-[#111A2E]">
                  All Categories ({categories.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "category", data: null })}
                  className="px-4 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Category</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {categories
                  .filter(
                    (c) =>
                      !q ||
                      c.name.toLowerCase().includes(q) ||
                      c.slug.toLowerCase().includes(q)
                  )
                  .map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#E4E7EC] bg-white overflow-hidden flex flex-col"
                    >
                      <div className="h-28 w-full bg-[#F2F4F7] overflow-hidden">
                        {c.imageUrl && (
                          <img
                            src={c.imageUrl}
                            alt={c.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-[#111A2E] truncate">{c.name}</span>
                            <span className="text-[11px] font-mono text-[#667085]">#{c.displayOrder}</span>
                          </div>
                          <p className="text-[11px] font-mono text-[#667085] truncate">/{c.slug}</p>
                          <p className="text-[11px] text-[#475467] mt-1 line-clamp-1">
                            {c.subcategories.join(" · ")}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#EEF0F4] flex items-center justify-between text-xs">
                          <span className={c.isActive ? "text-[#14284B] font-medium" : "text-[#667085]"}>
                            {c.isActive ? "Active" : "Hidden"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditTarget({ type: "category", data: c })}
                              className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                              title="Edit Category"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  label: `category "${c.name}"`,
                                  onConfirm: () =>
                                    runProtected(
                                      () => api.deleteAdminCategory(c.id),
                                      "Category deleted."
                                    ),
                                })
                              }
                              className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete Category"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 4. PRODUCTS TABLE */}
          {activeTab === "products" && (
            <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                  Products Table ({products.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "product", data: null })}
                  className="px-3.5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
              </div>
              <div className="px-5 py-3 border-b border-[#E4E7EC] flex flex-wrap items-center gap-4 text-xs">
                <select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border border-[#E4E7EC] rounded-lg px-2 py-1.5">
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
                  Low stock (5 or fewer)
                </label>
                <span className="text-[#667085]">Change a price or stock number, then press Enter.</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Store</th>
                      <th className="px-4 py-3 text-right">Price / MRP</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {products
                      .filter((p) => (!catFilter || p.categoryId === catFilter) && (!lowOnly || p.availableStock <= 5))
                      .filter(
                        (p) =>
                          !q ||
                          p.name.toLowerCase().includes(q) ||
                          p.brand.toLowerCase().includes(q) ||
                          p.id.toLowerCase().includes(q)
                      )
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-[#F6F7F9]/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.imageUrls[0]}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover border border-[#E4E7EC] shrink-0"
                              />
                              <div>
                                <span className="font-semibold text-[#111A2E] block">{p.name}</span>
                                <span className="text-[11px] text-[#667085]">
                                  {p.brand} · {p.unit}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[#475467]">{getCategoryName(p.categoryId)}</td>
                          <td className="px-4 py-3 text-[#475467]">{getSupplierName(p.supplierId)}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            ₹<input
                              key={p.price}
                              type="number"
                              min={1}
                              aria-label={`Price of ${p.name}`}
                              defaultValue={p.price}
                              onKeyDown={(e) => {
                                const v = Number(e.currentTarget.value);
                                if (e.key === "Enter" && v > 0) runProtected(() => api.saveAdminProduct({ ...p, price: v, mrp: Math.max(v, p.mrp) }), "Price updated.");
                              }}
                              className="w-16 border border-[#E4E7EC] rounded px-1.5 py-1 text-right font-bold"
                            />
                            <span className="text-[#667085] ml-1 line-through">₹{p.mrp}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            <input
                              key={p.availableStock}
                              type="number"
                              min={0}
                              aria-label={`Stock of ${p.name}`}
                              defaultValue={p.availableStock}
                              onKeyDown={(e) => {
                                const raw = e.currentTarget.value;
                                if (e.key === "Enter" && raw !== "" && Number(raw) >= 0) runProtected(() => api.saveAdminProduct({ ...p, availableStock: Number(raw) }), "Stock updated.");
                              }}
                              className="w-16 border border-[#E4E7EC] rounded px-1.5 py-1 text-right"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <span className={p.isActive ? "text-[#14284B] font-medium" : "text-rose-700 font-medium"}>
                              {p.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditTarget({ type: "product", data: p })}
                                className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    label: `product "${p.name}"`,
                                    onConfirm: () =>
                                      runProtected(
                                        () => api.deleteAdminProduct(p.id),
                                        "Product deleted."
                                      ),
                                  })
                                }
                                className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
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
            </div>
          )}

          {/* 5. SUPPLIERS / STORES TABLE */}
          {activeTab === "suppliers" && (
            <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                  Merchant Stores Table ({suppliers.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "supplier", data: null })}
                  className="px-3.5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Store</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Store & Owner</th>
                      <th className="px-4 py-3">City / PIN</th>
                      <th className="px-4 py-3">FSSAI & GST</th>
                      <th className="px-4 py-3 text-right">Delivered</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {suppliers
                      .filter(
                        (s) =>
                          !q ||
                          s.shopName.toLowerCase().includes(q) ||
                          s.ownerName.toLowerCase().includes(q) ||
                          s.city.toLowerCase().includes(q)
                      )
                      .map((s) => {
                        const deliveredCount = orders.filter(
                          (o) => o.supplierId === s.id && o.status === "Delivered"
                        ).length;
                        return (
                          <tr key={s.id} className="hover:bg-[#F6F7F9]/60">
                            <td className="px-4 py-3">
                              <span className="font-semibold text-[#111A2E] block">{s.shopName}</span>
                              <span className="text-[11px] text-[#667085]">
                                {s.ownerName} · {s.phone}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#475467]">
                              {s.city} ({s.pinCode})
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-[#475467]">
                              {s.fssaiNumber}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">{deliveredCount}</td>
                            <td className="px-4 py-3">
                              <span className={s.isOpen ? "text-[#14284B] font-medium" : "text-[#667085]"}>
                                {s.isOpen ? "Open" : "Closed"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: "supplier", data: s })}
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      label: `store "${s.shopName}"`,
                                      onConfirm: () =>
                                        runProtected(
                                          () => api.deleteAdminSupplier(s.id),
                                          "Store deleted."
                                        ),
                                    })
                                  }
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. ORDERS TABLE */}
          {activeTab === "orders" && (
            <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                  Orders Table ({orders.length})
                </h2>
              </div>
              {orders.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#667085]">
                  No orders have been placed yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Order #</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Store</th>
                        <th className="px-4 py-3">Rider</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF0F4]">
                      {orders
                        .filter(
                          (o) =>
                            !q ||
                            o.orderNumber.toLowerCase().includes(q) ||
                            o.customerName.toLowerCase().includes(q) ||
                            o.supplierName.toLowerCase().includes(q)
                        )
                        .map((o) => (
                          <tr key={o.id} className="hover:bg-[#F6F7F9]/60">
                            <td className="px-4 py-3 font-mono font-bold">#{o.orderNumber}</td>
                            <td className="px-4 py-3">
                              <span className="font-semibold block">{o.customerName}</span>
                              <span className="text-[11px] text-[#667085]">{o.customerPhone}</span>
                            </td>
                            <td className="px-4 py-3 text-[#475467]">{o.supplierName}</td>
                            <td className="px-4 py-3 text-[#475467]">{o.deliveryPartnerName || "Unassigned"}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-bold">
                              ₹{o.totalAmount}
                            </td>
                            <td className="px-4 py-3 font-medium text-[#14284B]">{o.status}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: "order", data: o })}
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      label: `order #${o.orderNumber}`,
                                      onConfirm: () =>
                                        runProtected(
                                          () => api.deleteAdminOrder(o.id),
                                          "Order deleted."
                                        ),
                                    })
                                  }
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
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
          )}

          {/* 7. RIDERS TABLE */}
          {activeTab === "riders" && (
            <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                    Delivery Riders & KYC Verification ({riders.length})
                  </h2>
                  <p className="text-[11px] text-[#667085] mt-0.5">
                    Review DL, vehicle RC, and masked Aadhaar before allowing riders to go online.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "rider", data: null })}
                  className="px-3.5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Rider</span>
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="px-5 py-3 border-b border-[#EEF0F4] bg-[#F6F7F9]/60 flex flex-wrap items-center gap-2 text-xs font-medium">
                {(
                  [
                    { id: "all", label: `All (${riders.length})` },
                    { id: "pending", label: `Pending (${pendingRidersCount})` },
                    { id: "approved", label: `Approved (${approvedRidersCount})` },
                    { id: "rejected", label: `Rejected (${rejectedRidersCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRiderFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      riderFilter === tab.id
                        ? "bg-[#14284B] text-[#F6F7F9] border-[#14284B]"
                        : "bg-white text-[#475467] border-[#E4E7EC] hover:bg-[#EEF1F5]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Name & Phone</th>
                      <th className="px-4 py-3">KYC Documents</th>
                      <th className="px-4 py-3">Verification</th>
                      <th className="px-4 py-3 text-right">Deliveries</th>
                      <th className="px-4 py-3 text-right">Balance</th>
                      <th className="px-4 py-3">Duty</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {riders
                      .filter((r) => {
                        const status = getEffectiveRiderStatus(r);
                        if (riderFilter !== "all" && status !== riderFilter) return false;
                        if (!q) return true;
                        return (
                          r.fullName.toLowerCase().includes(q) ||
                          r.phone.toLowerCase().includes(q) ||
                          r.vehicleNumber.toLowerCase().includes(q) ||
                          r.drivingLicense.toLowerCase().includes(q)
                        );
                      })
                      .map((r) => {
                        const status = getEffectiveRiderStatus(r);
                        return (
                          <tr key={r.id} className="hover:bg-[#F6F7F9]/60">
                            <td className="px-4 py-3">
                              <span className="font-semibold block">{r.fullName}</span>
                              <span className="text-[11px] text-[#667085]">{r.phone}</span>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] space-y-0.5">
                              <div className="text-[#111A2E]">
                                {r.vehicleNumber}{" "}
                                <span className="text-[#667085] font-sans">
                                  ({r.vehicleType.replace("_", " ")})
                                </span>
                              </div>
                              <div className="text-[#475467]">DL: {r.drivingLicense}</div>
                              <div className="text-[#667085]">ID: {r.aadhaarNumber}</div>
                            </td>
                            <td className="px-4 py-3">
                              {status === "approved" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-[#14284B] border border-emerald-200 font-semibold text-[11px]">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Approved</span>
                                </span>
                              )}
                              {status === "pending" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                                  <Clock className="w-3 h-3" />
                                  <span>Pending</span>
                                </span>
                              )}
                              {status === "rejected" && (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[11px]">
                                    <XCircle className="w-3 h-3" />
                                    <span>Rejected</span>
                                  </span>
                                  {r.verificationNotes && (
                                    <p className="text-[10px] text-rose-700 max-w-[180px] truncate" title={r.verificationNotes}>
                                      {r.verificationNotes}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">{r.totalDeliveries}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">₹{r.pendingBalance}</td>
                            <td className="px-4 py-3">
                              <span className={r.isOnline ? "text-[#14284B] font-medium" : "text-[#667085]"}>
                                {r.isOnline ? "Online" : "Offline"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openRiderReview(r)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F7F9] border border-[#14284B]/25 text-[#14284B] hover:bg-[#14284B] hover:text-[#F6F7F9] text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                  Review
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: "rider", data: r })}
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                                  title="Edit rider"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      label: `rider "${r.fullName}"`,
                                      onConfirm: () =>
                                        runProtected(() => api.deleteAdminRider(r.id), "Rider deleted."),
                                    })
                                  }
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Delete rider"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {riders.filter((r) => {
                      const status = getEffectiveRiderStatus(r);
                      if (riderFilter !== "all" && status !== riderFilter) return false;
                      if (!q) return true;
                      return (
                        r.fullName.toLowerCase().includes(q) ||
                        r.phone.toLowerCase().includes(q) ||
                        r.vehicleNumber.toLowerCase().includes(q) ||
                        r.drivingLicense.toLowerCase().includes(q)
                      );
                    }).length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[#667085]">
                          No delivery riders match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8. USERS — 3 SEPARATE TABLES (CUSTOMERS, DELIVERY BOYS, SHOPKEEPERS) */}
          {activeTab === "users" && (() => {
            const matchesSearch = (u: (typeof users)[number]) =>
              !q ||
              u.fullName.toLowerCase().includes(q) ||
              (u.email || "").toLowerCase().includes(q) ||
              u.phone.toLowerCase().includes(q);

            const customerUsers = users.filter((u) => u.role === "customer" && matchesSearch(u));
            const deliveryUsers = users.filter((u) => u.role === "delivery" && matchesSearch(u));
            const shopkeeperUsers = users.filter((u) => u.role === "supplier" && matchesSearch(u));

            const sections = [
              {
                id: "customers",
                title: "Customers Table",
                subtitle: "Registered shoppers and marketplace buyers",
                badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
                icon: Users,
                rows: customerUsers,
                emptyText: "No customers found.",
                defaultRole: "customer" as const,
              },
              {
                id: "delivery",
                title: "Delivery Boys Table",
                subtitle: "Registered delivery partners and riders",
                badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
                icon: Truck,
                rows: deliveryUsers,
                emptyText: "No delivery boys found.",
                defaultRole: "delivery" as const,
              },
              {
                id: "shopkeepers",
                title: "Shopkeepers Table",
                subtitle: "Registered store owners and suppliers",
                badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
                icon: Store,
                rows: shopkeeperUsers,
                emptyText: "No shopkeepers found.",
                defaultRole: "supplier" as const,
              },
            ];

            return (
              <div className="space-y-6">
                {/* Summary Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="grid grid-cols-3 gap-3 flex-1 min-w-[260px]">
                    {sections.map((sec) => {
                      const SecIcon = sec.icon;
                      return (
                        <div
                          key={sec.id}
                          className="bg-white rounded-xl border border-[#E4E7EC] px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[#667085] truncate">
                              {sec.title.replace(" Table", "")}
                            </p>
                            <p className="text-xl font-bold text-[#111A2E] tabular-nums">
                              {sec.rows.length}
                            </p>
                          </div>
                          <span className={`p-2 rounded-lg border shrink-0 ${sec.badgeClass}`}>
                            <SecIcon className="w-4 h-4" />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditTarget({ type: "user", data: null })}
                    className="px-4 py-2.5 rounded-lg bg-[#14284B] hover:bg-[#1f3b6d] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add User</span>
                  </button>
                </div>

                {/* 3 Separate Tables */}
                {sections.map((sec) => {
                  const SecIcon = sec.icon;
                  return (
                    <div
                      key={sec.id}
                      className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden"
                    >
                      <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`p-2 rounded-lg border ${sec.badgeClass}`}>
                            <SecIcon className="w-4 h-4" />
                          </span>
                          <div>
                            <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                              {sec.title} ({sec.rows.length})
                            </h2>
                            <p className="text-[11px] text-[#667085]">{sec.subtitle}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditTarget({
                              type: "user",
                              data: { role: sec.defaultRole },
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#E4E7EC] bg-[#F6F7F9] hover:bg-[#EEF0F4] text-[#14284B] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add {sec.title.replace(/s? Table$/, "")}</span>
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                            <tr>
                              <th className="px-4 py-3">Name</th>
                              <th className="px-4 py-3">Phone / Email</th>
                              <th className="px-4 py-3">Role</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF0F4]">
                            {sec.rows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="px-4 py-6 text-center text-[#667085] text-xs"
                                >
                                  {sec.emptyText}
                                </td>
                              </tr>
                            ) : (
                              sec.rows.map((u) => (
                                <tr key={u.id} className="hover:bg-[#F6F7F9]/60">
                                  <td className="px-4 py-3 font-semibold text-[#111A2E]">
                                    {u.fullName}
                                  </td>
                                  <td className="px-4 py-3 text-[#475467]">
                                    {u.phone || "—"} {u.email ? `· ${u.email}` : ""}
                                  </td>
                                  <td className="px-4 py-3 font-mono">{u.role}</td>
                                  <td className="px-4 py-3">
                                    <span
                                      className={
                                        u.status === "active"
                                          ? "text-[#14284B] font-medium"
                                          : "text-rose-700 font-medium"
                                      }
                                    >
                                      {u.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setEditTarget({ type: "user", data: u })}
                                        className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                                        aria-label={`Edit ${u.fullName}`}
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            label: `user "${u.fullName}"`,
                                            onConfirm: () =>
                                              runProtected(
                                                () => api.deleteAdminUser(u.id),
                                                "User deleted."
                                              ),
                                          })
                                        }
                                        className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        aria-label={`Delete ${u.fullName}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* 9. SERVICE AREAS TABLE */}
          {activeTab === "serviceAreas" && (
            <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                  Service Areas Table ({serviceAreas.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setEditTarget({ type: "serviceArea", data: null })}
                  className="px-3.5 py-2 rounded-lg bg-[#14284B] text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Zone</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Hub Name</th>
                      <th className="px-4 py-3">City & PIN</th>
                      <th className="px-4 py-3 text-right">Radius</th>
                      <th className="px-4 py-3 text-right">Max ETA</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {serviceAreas
                      .filter(
                        (a) =>
                          !q ||
                          a.name.toLowerCase().includes(q) ||
                          a.city.toLowerCase().includes(q) ||
                          a.pinCode.includes(q)
                      )
                      .map((a) => (
                        <tr key={a.id} className="hover:bg-[#F6F7F9]/60">
                          <td className="px-4 py-3 font-semibold">{a.name}</td>
                          <td className="px-4 py-3 text-[#475467]">
                            {a.city}, {a.state} · {a.pinCode}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">{a.radiusKm} km</td>
                          <td className="px-4 py-3 text-right font-mono">{a.maxDeliveryMins} mins</td>
                          <td className="px-4 py-3">
                            <span className={a.isActive ? "text-[#14284B] font-medium" : "text-[#667085]"}>
                              {a.isActive ? "Active" : "Paused"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditTarget({ type: "serviceArea", data: a })}
                                className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] hover:bg-[#F6F7F9] cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    label: `service area "${a.name}"`,
                                    onConfirm: () =>
                                      runProtected(
                                        () => api.deleteAdminServiceArea(a.id),
                                        "Service area deleted."
                                      ),
                                  })
                                }
                                className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 hover:bg-rose-50 cursor-pointer"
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
            </div>
          )}

          {/* 10. PENALTIES & COMPLAINTS */}
          {activeTab === "governance" && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4E7EC]">
                  <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                    Supplier Penalties ({penalties.length})
                  </h2>
                </div>
                {penalties.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#667085]">No supplier penalties recorded.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                        <tr>
                          <th className="px-4 py-3">Order #</th>
                          <th className="px-4 py-3">Reason</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF0F4]">
                        {penalties.map((pen) => (
                          <tr key={pen.id}>
                            <td className="px-4 py-3 font-mono font-bold">#{pen.orderNumber}</td>
                            <td className="px-4 py-3 text-[#475467]">{pen.reason}</td>
                            <td className="px-4 py-3 text-right font-mono">₹{pen.amount}</td>
                            <td className="px-4 py-3 font-medium">{pen.status}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: "penalty", data: pen })}
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      label: `penalty #${pen.orderNumber}`,
                                      onConfirm: () =>
                                        runProtected(
                                          () => api.deleteAdminPenalty(pen.id),
                                          "Penalty deleted."
                                        ),
                                    })
                                  }
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 cursor-pointer"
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

              <div className="bg-white rounded-xl border border-[#E4E7EC] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4E7EC]">
                  <h2 className="font-serif text-lg font-semibold text-[#111A2E]">
                    Customer Complaints ({complaints.length})
                  </h2>
                </div>
                {complaints.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#667085]">No customer complaints filed.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F6F7F9] border-b border-[#E4E7EC] text-[#667085] text-[11px]">
                        <tr>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Subject</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF0F4]">
                        {complaints.map((c) => (
                          <tr key={c.id}>
                            <td className="px-4 py-3 font-semibold">{c.userName}</td>
                            <td className="px-4 py-3 text-[#475467]">{c.subject}</td>
                            <td className="px-4 py-3 font-medium">{c.status}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: "complaint", data: c })}
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-[#14284B] cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      label: `complaint "${c.subject}"`,
                                      onConfirm: () =>
                                        runProtected(
                                          () => api.deleteAdminComplaint(c.id),
                                          "Complaint deleted."
                                        ),
                                    })
                                  }
                                  className="p-1.5 rounded-lg border border-[#E4E7EC] text-rose-600 cursor-pointer"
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
        </main>
      </div>

      {/* Unified Create/Edit Modal */}
      <AdminEntityModal
        target={editTarget}
        categories={categories}
        suppliers={suppliers}
        riders={riders}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveModal}
      />

      {/* Delivery Partner KYC Review Modal */}
      {reviewRider && (() => {
        const validation = validateRiderDocuments({
          fullName: reviewRider.fullName,
          phone: reviewRider.phone,
          vehicleType: reviewRider.vehicleType,
          vehicleNumber: reviewRider.vehicleNumber,
          drivingLicense: reviewRider.drivingLicense,
          aadhaarNumber: reviewRider.aadhaarNumber,
        });
        const currentStatus = getEffectiveRiderStatus(reviewRider);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C1528]/75 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-[#E4E7EC] shadow-2xl max-w-lg w-full overflow-hidden max-h-[92vh] flex flex-col">
              <div className="px-5 py-4 bg-[#14284B] text-[#F6F7F9] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg font-semibold leading-tight">
                    Verify Delivery Partner
                  </h3>
                  <p className="text-[11px] text-[#FF8A3D] mt-0.5">
                    {reviewRider.fullName} · {reviewRider.vehicleType.replace("_", " ")} · Status:{" "}
                    <span className="capitalize font-semibold">{currentStatus}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewRider(null)}
                  className="text-white/70 hover:text-white p-1 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Automated Format Checks */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111A2E] uppercase tracking-wider text-[10px]">
                      Document Format Checks
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        validation.valid ? "text-[#14284B]" : "text-rose-700"
                      }`}
                    >
                      {validation.valid ? "All formats valid" : `${validation.issues.length} issue(s) detected`}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {validation.checks.map((check) => (
                      <div
                        key={check.key}
                        className={`p-2.5 rounded-lg border flex items-start gap-2.5 ${
                          check.valid
                            ? "bg-[#F6F7F9] border-[#E4E7EC]"
                            : "bg-rose-50 border-rose-200"
                        }`}
                      >
                        {check.valid ? (
                          <CheckCircle2 className="w-4 h-4 text-[#14284B] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111A2E]">{check.label}</span>
                            <span className="font-mono text-[11px] text-[#475467] truncate">
                              {check.value}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#667085] mt-0.5">{check.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Government Platform Verification */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#111A2E] uppercase tracking-wider text-[10px] block">
                        Government Platform Verification
                      </span>
                      <span className="text-[11px] text-[#667085]">
                        Auto-approves if all pass; auto-rejects if any check fails.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={govChecking || reviewSubmitting}
                      onClick={handleRunGovCheck}
                      className="px-3 py-1.5 rounded-lg bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 text-[#FF8A3D] ${govChecking ? "animate-spin" : ""}`} />
                      <span>{govChecking ? "Checking..." : "Check Gov Platforms"}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[11px] text-[#475467] shrink-0">
                      DOB (optional, for Sarathi DL):
                    </label>
                    <input
                      type="date"
                      value={govDob}
                      onChange={(e) => setGovDob(e.target.value)}
                      className="px-2 py-1 rounded border border-[#E4E7EC] bg-white text-[11px] font-mono"
                    />
                  </div>

                  {reviewRider.govVerification && (
                    <div
                      className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${
                        reviewRider.govVerification.overallStatus === "approved"
                          ? "bg-emerald-50 border-emerald-200 text-[#14284B]"
                          : reviewRider.govVerification.overallStatus === "rejected"
                          ? "bg-rose-50 border-rose-200 text-rose-800"
                          : "bg-white border-[#E4E7EC] text-[#475467]"
                      }`}
                    >
                      <strong className="block mb-0.5 capitalize">
                        Result: {reviewRider.govVerification.overallStatus.replace("_", " ")}
                        {reviewRider.govVerification.provider !== "none"
                          ? ` (${reviewRider.govVerification.provider})`
                          : ""}
                      </strong>
                      <span>{reviewRider.govVerification.summary}</span>
                      <div className="text-[10px] opacity-75 mt-1">
                        Checked {new Date(reviewRider.govVerification.checkedAt).toLocaleString()}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {(reviewRider.govVerification?.checks || [
                      {
                        key: "driving_license" as const,
                        label: "Driving License (DL)",
                        platform: "Sarathi / Parivahan",
                        status: reviewRider.vehicleType === "bicycle" ? ("skipped" as const) : ("unconfigured" as const),
                        detail:
                          reviewRider.vehicleType === "bicycle"
                            ? "Exempt for bicycle / electric cycle riders."
                            : "Click Check Gov Platforms or verify directly on Sarathi.",
                        officialUrl: "https://sarathi.parivahan.gov.in/",
                      },
                      {
                        key: "vehicle_rc" as const,
                        label: "Vehicle Registration (RC)",
                        platform: "Vahan / Parivahan",
                        status: reviewRider.vehicleType === "bicycle" ? ("skipped" as const) : ("unconfigured" as const),
                        detail:
                          reviewRider.vehicleType === "bicycle"
                            ? "Exempt for bicycle / electric cycle riders."
                            : "Click Check Gov Platforms or verify directly on Vahan.",
                        officialUrl: "https://parivahan.gov.in/parivahan/",
                      },
                      {
                        key: "identity_aadhaar" as const,
                        label: "Identity / Aadhaar (Masked)",
                        platform: "DigiLocker / UIDAI",
                        status: "unconfigured" as const,
                        detail: "Only the masked last 4 digits are stored. Cross-check via DigiLocker or phone call.",
                        officialUrl: "https://www.digilocker.gov.in/",
                      },
                    ]).map((gc) => (
                      <div
                        key={gc.key}
                        className="p-2.5 rounded-lg bg-white border border-[#E4E7EC] flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[#111A2E]">{gc.label}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize ${
                                gc.status === "verified"
                                  ? "bg-emerald-50 text-[#14284B] border-emerald-200"
                                  : gc.status === "failed"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : gc.status === "error"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-[#F6F7F9] text-[#667085] border-[#E4E7EC]"
                              }`}
                            >
                              {gc.status === "unconfigured"
                                ? "Not connected"
                                : gc.status === "skipped"
                                ? "Exempt / Local"
                                : gc.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#667085]">{gc.detail}</p>
                        </div>
                        <a
                          href={gc.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] font-semibold text-[#14284B] hover:underline flex items-center gap-1 shrink-0 whitespace-nowrap mt-0.5"
                        >
                          <span>{gc.platform.split(" ")[0]}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rejection Issue Presets */}
                <div className="space-y-2">
                  <label className="font-semibold text-[#111A2E] uppercase tracking-wider text-[10px] block">
                    Issue / Notes (Required when rejecting)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RIDER_REJECTION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReviewNotes(preset);
                          setReviewError(null);
                        }}
                        className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer transition-colors ${
                          reviewNotes === preset
                            ? "bg-rose-50 border-rose-300 text-rose-800 font-semibold"
                            : "bg-white border-[#E4E7EC] text-[#475467] hover:bg-[#F6F7F9]"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => {
                      setReviewNotes(e.target.value);
                      if (reviewError) setReviewError(null);
                    }}
                    placeholder="Explain the exact issue if rejecting (e.g. Driving license invalid or expired), or add an optional approval note..."
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white focus:outline-none focus:border-[#14284B] text-xs"
                  />
                  {reviewError && (
                    <p className="text-[11px] text-rose-700 font-medium">{reviewError}</p>
                  )}
                </div>

                {reviewRider.verifiedAt && (
                  <p className="text-[11px] text-[#667085]">
                    Last reviewed {new Date(reviewRider.verifiedAt).toLocaleString()}
                    {reviewRider.verifiedBy ? ` by ${reviewRider.verifiedBy}` : ""}
                  </p>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-[#E4E7EC] bg-[#F6F7F9] flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={reviewSubmitting}
                  onClick={() => setReviewRider(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E4E7EC] bg-white text-[#475467] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reviewSubmitting}
                  onClick={() => handleRiderDecision("rejected")}
                  className="px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject with Reason</span>
                </button>
                <button
                  type="button"
                  disabled={reviewSubmitting}
                  onClick={() => handleRiderDecision("approved")}
                  className="px-4 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#FF8A3D]" />
                  <span>Approve Partner</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Safe Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C1528]/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-[#E4E7EC] shadow-2xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="font-serif text-lg font-semibold text-[#111A2E]">Confirm Permanent Delete</h3>
            <p className="text-[#475467] leading-relaxed">
              Delete {deleteTarget.label}? This action immediately updates your live storefront and Cloudflare D1 database.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E4E7EC] bg-white text-[#475467] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = deleteTarget.onConfirm;
                  setDeleteTarget(null);
                  await fn();
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
