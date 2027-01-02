import React, { useState, useEffect, useRef } from "react";
import { X, Image as ImageIcon, Check, Upload } from "lucide-react";
import { CURATED_IMAGE_GALLERY } from "../data/marketplaceCatalog";
import type {
  Category,
  Product,
  SupplierProfile,
  DeliveryPartner,
  Order,
  OrderStatus,
  User,
  SupplierPenalty,
  CustomerComplaint,
  ServiceArea,
  StorefrontConfig,
  HeroTemplateSlide,
} from "../types/marketplace";

export type AdminEditTarget =
  | { type: "storefront"; data: StorefrontConfig }
  | { type: "heroSlide"; data: Partial<HeroTemplateSlide> | null }
  | { type: "category"; data: Partial<Category> | null }
  | { type: "product"; data: Partial<Product> | null }
  | { type: "supplier"; data: Partial<SupplierProfile> | null }
  | { type: "order"; data: Order }
  | { type: "rider"; data: Partial<DeliveryPartner> | null }
  | { type: "user"; data: Partial<User> | null }
  | { type: "penalty"; data: SupplierPenalty }
  | { type: "complaint"; data: CustomerComplaint }
  | { type: "serviceArea"; data: Partial<ServiceArea> | null };

interface AdminEntityModalProps {
  target: AdminEditTarget | null;
  categories: Category[];
  suppliers: SupplierProfile[];
  riders: DeliveryPartner[];
  onClose: () => void;
  onSave: (target: AdminEditTarget, formState: any) => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  "Payment Pending",
  "Payment Successful",
  "Awaiting Supplier Acceptance",
  "Supplier Accepted",
  "Supplier Rejected",
  "Preparing",
  "Packed",
  "Rider Assigned",
  "Picked Up",
  "Out for Delivery",
  "Delivered",
  "Cancellation Requested",
  "Cancelled",
  "Refund Pending",
  "Refund Completed",
];

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const maxWidth = 1280;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);
        resolve(compressed.length <= 1_400_000 ? compressed : canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const ImageFieldWithPicker: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label, value, onChange }) => {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
      setGalleryOpen(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to load image.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#111A2E]">{label}</label>
        <div className="flex items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="text-[11px] font-semibold text-white bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 px-2.5 py-1 rounded-md flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Upload className="w-3 h-3 text-[#FF8A3D]" />
            <span>{uploading ? "Loading..." : "Pick from Device"}</span>
          </button>
          <button
            type="button"
            onClick={() => setGalleryOpen((prev) => !prev)}
            className="text-[11px] font-semibold text-[#14284B] hover:text-[#D4560F] flex items-center gap-1 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{galleryOpen ? "Hide Gallery" : "Choose Studio Image"}</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1">
          {uploadError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <div className="w-20 h-14 rounded-lg border border-[#E4E7EC] overflow-hidden bg-[#F2F4F7] shrink-0">
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : null}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..., /images/..., or pick from device"
          className="flex-1 px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white text-xs font-mono text-[#111A2E] focus:outline-none focus:border-[#14284B]"
        />
      </div>

      {galleryOpen && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] max-h-48 overflow-y-auto">
          {CURATED_IMAGE_GALLERY.map((item) => {
            const active = value === item.url;
            return (
              <button
                type="button"
                key={item.url}
                onClick={() => {
                  onChange(item.url);
                  setGalleryOpen(false);
                }}
                className={`group rounded-lg overflow-hidden border text-left transition-all cursor-pointer bg-white ${
                  active ? "border-[#14284B] ring-1 ring-[#14284B]" : "border-[#E4E7EC] hover:border-[#D4560F]"
                }`}
              >
                <div className="h-12 w-full relative overflow-hidden bg-[#F2F4F7]">
                  <img
                    src={item.url}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {active && (
                    <span className="absolute top-1 right-1 bg-[#14284B] text-white rounded-full p-0.5">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
                <span className="block px-1.5 py-1 text-[10px] font-medium text-[#111A2E] truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AdminEntityModal: React.FC<AdminEntityModalProps> = ({
  target,
  categories,
  suppliers,
  riders,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    switch (target.type) {
      case "storefront":
        setForm({ ...target.data });
        break;
      case "heroSlide":
        setForm({
          id: target.data?.id || undefined,
          label: target.data?.label || "",
          eyebrow: target.data?.eyebrow || "Curated Showcase",
          title: target.data?.title || "",
          subtitle: target.data?.subtitle || "",
          imageUrl:
            target.data?.imageUrl || "/src/assets/images/hero_marketplace_showcase_1798112285958.jpg",
          ctaLabel: target.data?.ctaLabel || "Explore Collection",
          categoryId: target.data?.categoryId || "",
          displayOrder: target.data?.displayOrder ?? 1,
          isActive: target.data?.isActive ?? true,
          bgColor: target.data?.bgColor || "#0C1528",
          eyebrowColor: target.data?.eyebrowColor || "#FF8A3D",
          textColor: target.data?.textColor || "#F6F7F9",
          ctaBgColor: target.data?.ctaBgColor || "#FF8A3D",
          ctaTextColor: target.data?.ctaTextColor || "#111A2E",
          discountText: target.data?.discountText || "",
          discountBgColor: target.data?.discountBgColor || "#D4560F",
        });
        break;
      case "category":
        setForm({
          id: target.data?.id || undefined,
          name: target.data?.name || "",
          slug: target.data?.slug || "",
          imageUrl:
            target.data?.imageUrl || "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg",
          iconName: target.data?.iconName || "ShoppingBag",
          displayOrder: target.data?.displayOrder ?? categories.length + 1,
          isActive: target.data?.isActive ?? true,
          subcategoriesText: (target.data?.subcategories || ["Daily Essentials"]).join(", "),
          bgColor: target.data?.bgColor || "#ffffff",
          textColor: target.data?.textColor || "#111A2E",
          borderColor: target.data?.borderColor || "#E4E7EC",
          buttonSize: target.data?.buttonSize || "md",
          discountText: target.data?.discountText || "",
          discountBgColor: target.data?.discountBgColor || "#D4560F",
        });
        break;
      case "product":
        setForm({
          id: target.data?.id || undefined,
          name: target.data?.name || "",
          brand: target.data?.brand || "",
          description: target.data?.description || "",
          categoryId: target.data?.categoryId || categories[0]?.id || "cat-1",
          subcategoryId: target.data?.subcategoryId || "",
          supplierId: target.data?.supplierId || suppliers[0]?.id || "supp-101",
          price: target.data?.price ?? 99,
          mrp: target.data?.mrp ?? 120,
          unit: target.data?.unit || "500 g",
          netQuantity: target.data?.netQuantity || target.data?.unit || "500 g",
          availableStock: target.data?.availableStock ?? 25,
          imageUrl:
            target.data?.imageUrls?.[0] || "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg",
          countryOfOrigin: target.data?.countryOfOrigin || "India",
          isActive: target.data?.isActive ?? true,
          isApproved: target.data?.isApproved ?? true,
        });
        break;
      case "supplier":
        setForm({
          id: target.data?.id || undefined,
          shopName: target.data?.shopName || "",
          ownerName: target.data?.ownerName || "",
          phone: target.data?.phone || "",
          email: target.data?.email || "",
          address: target.data?.address || "",
          city: target.data?.city || "Hyderabad",
          state: target.data?.state || "Telangana",
          pinCode: target.data?.pinCode || "500081",
          deliveryRadiusKm: target.data?.deliveryRadiusKm ?? 5,
          preparationTimeMins: target.data?.preparationTimeMins ?? 5,
          rating: target.data?.rating ?? 4.8,
          fssaiNumber: target.data?.fssaiNumber || "",
          gstinNumber: target.data?.gstinNumber || "",
          bannerUrl:
            target.data?.bannerUrl || "/src/assets/images/category_fresh_fruits_veg_1798106518734.jpg",
          isOpen: target.data?.isOpen ?? true,
          isVerified: target.data?.isVerified ?? true,
        });
        break;
      case "order":
        setForm({
          id: target.data.id,
          status: target.data.status,
          paymentStatus: target.data.paymentStatus,
          deliveryPartnerId: target.data.deliveryPartnerId || "",
          deliveryOtp: target.data.deliveryOtp,
          totalAmount: target.data.totalAmount,
          deliveryNotes: target.data.deliveryNotes || "",
        });
        break;
      case "rider":
        setForm({
          id: target.data?.id || undefined,
          fullName: target.data?.fullName || "",
          phone: target.data?.phone || "",
          vehicleType: target.data?.vehicleType || "ev_scooter",
          vehicleNumber: target.data?.vehicleNumber || "",
          drivingLicense: target.data?.drivingLicense || "",
          aadhaarNumber: target.data?.aadhaarNumber || "",
          totalDeliveries: target.data?.totalDeliveries ?? 0,
          pendingBalance: target.data?.pendingBalance ?? 0,
          isOnline: target.data?.isOnline ?? true,
          isVerified: target.data?.isVerified ?? true,
        });
        break;
      case "user":
        setForm({
          id: target.data?.id || undefined,
          fullName: target.data?.fullName || "",
          phone: target.data?.phone || "",
          email: target.data?.email || "",
          role: target.data?.role || "customer",
          status: target.data?.status || "active",
        });
        break;
      case "penalty":
        setForm({
          id: target.data.id,
          amount: target.data.amount,
          reason: target.data.reason,
          status: target.data.status,
          disputeReason: target.data.disputeReason || "",
        });
        break;
      case "complaint":
        setForm({
          id: target.data.id,
          status: target.data.status,
          category: target.data.category,
          subject: target.data.subject,
          message: target.data.message,
          resolutionNotes: target.data.resolutionNotes || "",
        });
        break;
      case "serviceArea":
        setForm({
          id: target.data?.id || undefined,
          name: target.data?.name || "",
          city: target.data?.city || "Hyderabad",
          state: target.data?.state || "Telangana",
          pinCode: target.data?.pinCode || "500081",
          centerLat: target.data?.centerLat ?? 17.4485,
          centerLng: target.data?.centerLng ?? 78.3908,
          radiusKm: target.data?.radiusKm ?? 5,
          maxDeliveryMins: target.data?.maxDeliveryMins ?? 10,
          isActive: target.data?.isActive ?? true,
        });
        break;
    }
  }, [target, categories.length, suppliers]);

  if (!target) return null;

  const isCreate =
    target.type !== "storefront" &&
    target.type !== "order" &&
    target.type !== "penalty" &&
    target.type !== "complaint" &&
    !(target.data && "id" in target.data && target.data.id);

  const headingMap: Record<AdminEditTarget["type"], string> = {
    storefront: "Edit Storefront Template Settings",
    heroSlide: isCreate ? "Add Hero Template Slide" : "Edit Hero Template Slide",
    category: isCreate ? "Create Category" : "Edit Category",
    product: isCreate ? "Add Product" : "Edit Product",
    supplier: isCreate ? "Add Partner Store" : "Edit Partner Store",
    order: `Edit Order #${target.type === "order" ? target.data.orderNumber : ""}`,
    rider: isCreate ? "Add Delivery Rider" : "Edit Delivery Rider",
    user: isCreate ? "Add User Account" : "Edit User Account",
    penalty: "Edit Supplier Penalty Record",
    complaint: "Edit Consumer Grievance Ticket",
    serviceArea: isCreate ? "Add Service Area Hub" : "Edit Service Area Hub",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(target, form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-[#E4E7EC] bg-white text-xs text-[#111A2E] focus:outline-none focus:border-[#14284B]";
  const labelClass = "block text-xs font-semibold text-[#111A2E] mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0C1528]/75 backdrop-blur-xs">
      <div className="bg-[#F6F7F9] rounded-2xl border border-[#E4E7EC] shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-[#E4E7EC] flex items-center justify-between">
          <h3 className="font-serif text-lg font-semibold text-[#111A2E]">{headingMap[target.type]}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#111A2E] hover:bg-[#F6F7F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {target.type === "storefront" && (
            <>
              <div>
                <label className={labelClass}>Storefront Brand Name</label>
                <input
                  type="text"
                  required
                  value={form.brandName || ""}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#14284B]">
                    Website Main Banner Image
                  </p>
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#111A2E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.showMainBanner !== false}
                      onChange={(e) => setForm({ ...form, showMainBanner: e.target.checked })}
                      className="rounded border-[#C3C9D4] text-[#14284B]"
                    />
                    <span>Show on Homepage</span>
                  </label>
                </div>
                <ImageFieldWithPicker
                  label="Main Banner Image (Upload from Device or Paste URL)"
                  value={form.mainBannerImageUrl || ""}
                  onChange={(url) => setForm({ ...form, mainBannerImageUrl: url })}
                />
              </div>
              <ImageFieldWithPicker
                label='"All Essentials" Department Cover Image'
                value={form.allEssentialsImageUrl || ""}
                onChange={(url) => setForm({ ...form, allEssentialsImageUrl: url })}
              />
              <div>
                <label className={labelClass}>Top Delivery Promise Copy</label>
                <input
                  type="text"
                  required
                  value={form.deliveryPromiseText || ""}
                  onChange={(e) => setForm({ ...form, deliveryPromiseText: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Footer Legal Brand Name</label>
                <input
                  type="text"
                  required
                  value={form.footerBrandText || ""}
                  onChange={(e) => setForm({ ...form, footerBrandText: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#14284B]">
                  Customer Care & Support Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Helpline Number
                    </label>
                    <input
                      type="text"
                      value={form.supportPhone || ""}
                      onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                      placeholder="+91 40 2345 6789"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Toll-Free Number
                    </label>
                    <input
                      type="text"
                      value={form.supportTollFree || ""}
                      onChange={(e) => setForm({ ...form, supportTollFree: e.target.value })}
                      placeholder="1800-FLASH-BAZAAR"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Support Email
                    </label>
                    <input
                      type="email"
                      value={form.supportEmail || ""}
                      onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                      placeholder="support@omnibazaar.in"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Support Hours
                    </label>
                    <input
                      type="text"
                      value={form.supportHours || ""}
                      onChange={(e) => setForm({ ...form, supportHours: e.target.value })}
                      placeholder="24/7 Active"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                    Office / Grievance Address
                  </label>
                  <input
                    type="text"
                    value={form.supportAddress || ""}
                    onChange={(e) => setForm({ ...form, supportAddress: e.target.value })}
                    placeholder="HITEC City, Hyderabad, Telangana 500081"
                    className={inputClass}
                  />
                </div>
              </div>
            </>
          )}

          {target.type === "heroSlide" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Template Label *</label>
                  <input
                    type="text"
                    required
                    value={form.label || ""}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    placeholder="e.g. Kitchen & Bakery"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Eyebrow Kicker</label>
                  <input
                    type="text"
                    value={form.eyebrow || ""}
                    onChange={(e) => setForm({ ...form, eyebrow: e.target.value })}
                    placeholder="e.g. Oven-Warm Artisanal Bakes"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Hero Display Headline *</label>
                <input
                  type="text"
                  required
                  value={form.title || ""}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Subtitle</label>
                <textarea
                  rows={2}
                  value={form.subtitle || ""}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className={inputClass}
                />
              </div>
              <ImageFieldWithPicker
                label="Template Background Image *"
                value={form.imageUrl || ""}
                onChange={(url) => setForm({ ...form, imageUrl: url })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>CTA Button Text</label>
                  <input
                    type="text"
                    value={form.ctaLabel || ""}
                    onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Linked Category</label>
                  <select
                    value={form.categoryId || ""}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">All Essentials (Unfiltered)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Slide Order</label>
                  <input
                    type="number"
                    min={1}
                    value={form.displayOrder ?? 1}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#14284B]">
                  Template Colors
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    { key: "bgColor", label: "Overlay Bg", fallback: "#0C1528" },
                    { key: "eyebrowColor", label: "Accent", fallback: "#FF8A3D" },
                    { key: "textColor", label: "Text", fallback: "#F6F7F9" },
                    { key: "ctaBgColor", label: "Button Bg", fallback: "#FF8A3D" },
                    { key: "ctaTextColor", label: "Button Text", fallback: "#111A2E" },
                  ].map((c) => (
                    <div key={c.key} className="space-y-1">
                      <label className="block text-[10px] font-semibold text-[#475467]">
                        {c.label}
                      </label>
                      <div className="flex items-center gap-1.5 bg-white border border-[#E4E7EC] rounded-lg px-1.5 py-1">
                        <input
                          type="color"
                          value={form[c.key] || c.fallback}
                          onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                          className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
                        />
                        <input
                          type="text"
                          value={form[c.key] || c.fallback}
                          onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                          className="w-full text-[10px] font-mono text-[#111A2E] focus:outline-none min-w-0"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Discount Badge (Optional)
                  </p>
                  {form.discountText ? (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discountText: "" })}
                      className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      Remove Discount
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discountText: "20% OFF" })}
                      className="text-[11px] font-semibold text-[#14284B] hover:underline cursor-pointer"
                    >
                      + Add Discount
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Discount Label (leave blank to hide)
                    </label>
                    <input
                      type="text"
                      value={form.discountText || ""}
                      onChange={(e) => setForm({ ...form, discountText: e.target.value })}
                      placeholder="e.g. 25% OFF, FLAT ₹50 OFF"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Badge Color
                    </label>
                    <div className="flex items-center gap-1.5 bg-white border border-[#E4E7EC] rounded-lg px-2 py-1.5">
                      <input
                        type="color"
                        value={form.discountBgColor || "#D4560F"}
                        onChange={(e) => setForm({ ...form, discountBgColor: e.target.value })}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={form.discountBgColor || "#D4560F"}
                        onChange={(e) => setForm({ ...form, discountBgColor: e.target.value })}
                        className="w-full text-[11px] font-mono text-[#111A2E] focus:outline-none min-w-0"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 font-medium text-[#111A2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isActive)}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Show this template slide in live storefront</span>
              </label>
            </>
          )}

          {target.type === "category" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Category Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name || ""}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm({
                        ...form,
                        name: nextName,
                        slug: form.id
                          ? form.slug
                          : nextName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
                      });
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>URL Slug *</label>
                  <input
                    type="text"
                    required
                    value={form.slug || ""}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <ImageFieldWithPicker
                label="Category Thumbnail Image"
                value={form.imageUrl || ""}
                onChange={(url) => setForm({ ...form, imageUrl: url })}
              />
              <div>
                <label className={labelClass}>Subcategories (comma separated)</label>
                <input
                  type="text"
                  value={form.subcategoriesText || ""}
                  onChange={(e) => setForm({ ...form, subcategoriesText: e.target.value })}
                  placeholder="Fresh Apples, Mangoes, Citrus"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Button Size</label>
                  <select
                    value={form.buttonSize || "md"}
                    onChange={(e) => setForm({ ...form, buttonSize: e.target.value })}
                    className={inputClass}
                  >
                    <option value="sm">Small (Compact)</option>
                    <option value="md">Medium (Default)</option>
                    <option value="lg">Large (Featured)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Display Order</label>
                  <input
                    type="number"
                    min={1}
                    value={form.displayOrder ?? 1}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#14284B]">
                  Category Button Colors
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { key: "bgColor", label: "Background", fallback: "#ffffff" },
                    { key: "textColor", label: "Text Color", fallback: "#111A2E" },
                    { key: "borderColor", label: "Border", fallback: "#E4E7EC" },
                  ].map((c) => (
                    <div key={c.key} className="space-y-1">
                      <label className="block text-[10px] font-semibold text-[#475467]">
                        {c.label}
                      </label>
                      <div className="flex items-center gap-1.5 bg-white border border-[#E4E7EC] rounded-lg px-1.5 py-1">
                        <input
                          type="color"
                          value={form[c.key] || c.fallback}
                          onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                          className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
                        />
                        <input
                          type="text"
                          value={form[c.key] || c.fallback}
                          onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                          className="w-full text-[10px] font-mono text-[#111A2E] focus:outline-none min-w-0"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Category Discount Badge (Optional)
                  </p>
                  {form.discountText ? (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discountText: "" })}
                      className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      Remove Discount
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, discountText: "15% OFF" })}
                      className="text-[11px] font-semibold text-[#14284B] hover:underline cursor-pointer"
                    >
                      + Add Discount
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Discount Label (leave blank to hide)
                    </label>
                    <input
                      type="text"
                      value={form.discountText || ""}
                      onChange={(e) => setForm({ ...form, discountText: e.target.value })}
                      placeholder="e.g. 20% OFF, UP TO 30%"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#475467] mb-1">
                      Badge Color
                    </label>
                    <div className="flex items-center gap-1.5 bg-white border border-[#E4E7EC] rounded-lg px-2 py-1.5">
                      <input
                        type="color"
                        value={form.discountBgColor || "#D4560F"}
                        onChange={(e) => setForm({ ...form, discountBgColor: e.target.value })}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={form.discountBgColor || "#D4560F"}
                        onChange={(e) => setForm({ ...form, discountBgColor: e.target.value })}
                        className="w-full text-[11px] font-mono text-[#111A2E] focus:outline-none min-w-0"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 font-medium text-[#111A2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isActive)}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Active on Storefront</span>
              </label>
            </>
          )}

          {target.type === "product" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Product Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Brand *</label>
                  <input
                    type="text"
                    required
                    value={form.brand || ""}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Category</label>
                  <select
                    value={form.categoryId || ""}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className={inputClass}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Subcategory</label>
                  <select
                    value={form.subcategoryId || ""}
                    onChange={(e) => setForm({ ...form, subcategoryId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">None</option>
                    {categories.find((c) => c.id === form.categoryId)?.subcategories.map((x) => (
                      <option key={x} value={x}>{x}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Partner Store</label>
                  <select
                    value={form.supplierId || ""}
                    onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                    className={inputClass}
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shopName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className={labelClass}>Selling ₹ *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.price ?? 0}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>MRP ₹</label>
                  <input
                    type="number"
                    min={1}
                    value={form.mrp ?? 0}
                    onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Unit</label>
                  <input
                    type="text"
                    value={form.unit || ""}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={form.availableStock ?? 0}
                    onChange={(e) => setForm({ ...form, availableStock: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <ImageFieldWithPicker
                label="Product Photo"
                value={form.imageUrl || ""}
                onChange={(url) => setForm({ ...form, imageUrl: url })}
              />
              <div>
                <label className={labelClass}>Description</label>
                <textarea
                  rows={2}
                  value={form.description || ""}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isActive)}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  <span>Visible & In Stock</span>
                </label>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isApproved)}
                    onChange={(e) => setForm({ ...form, isApproved: e.target.checked })}
                  />
                  <span>Owner Approved</span>
                </label>
              </div>
            </>
          )}

          {target.type === "supplier" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={form.shopName || ""}
                    onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Owner Name *</label>
                  <input
                    type="text"
                    required
                    value={form.ownerName || ""}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Phone *</label>
                  <input
                    type="text"
                    required
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Address *</label>
                <input
                  type="text"
                  required
                  value={form.address || ""}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>City</label>
                  <input
                    type="text"
                    value={form.city || ""}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>PIN Code</label>
                  <input
                    type="text"
                    value={form.pinCode || ""}
                    onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Radius (km)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.deliveryRadiusKm ?? 5}
                    onChange={(e) => setForm({ ...form, deliveryRadiusKm: Number(e.target.value) })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>FSSAI License</label>
                  <input
                    type="text"
                    value={form.fssaiNumber || ""}
                    onChange={(e) => setForm({ ...form, fssaiNumber: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>GSTIN</label>
                  <input
                    type="text"
                    value={form.gstinNumber || ""}
                    onChange={(e) => setForm({ ...form, gstinNumber: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <ImageFieldWithPicker
                label="Store Banner Image"
                value={form.bannerUrl || ""}
                onChange={(url) => setForm({ ...form, bannerUrl: url })}
              />
              <div className="flex gap-6">
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isOpen)}
                    onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
                  />
                  <span>Store Open for Orders</span>
                </label>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isVerified)}
                    onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
                  />
                  <span>Verified Partner</span>
                </label>
              </div>
            </>
          )}

          {target.type === "order" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Order Lifecycle Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Payment Status</label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                    className={inputClass}
                  >
                    <option value="authorized">authorized</option>
                    <option value="captured">captured</option>
                    <option value="refunded">refunded</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Assign Rider</label>
                  <select
                    value={form.deliveryPartnerId || ""}
                    onChange={(e) => {
                      const chosen = riders.find((r) => r.id === e.target.value);
                      setForm({
                        ...form,
                        deliveryPartnerId: e.target.value || null,
                        deliveryPartnerName: chosen?.fullName || undefined,
                        deliveryPartnerPhone: chosen?.phone || undefined,
                      });
                    }}
                    className={inputClass}
                  >
                    <option value="">Unassigned</option>
                    {riders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Delivery PIN</label>
                  <input
                    type="text"
                    value={form.deliveryOtp || ""}
                    onChange={(e) => setForm({ ...form, deliveryOtp: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Total Amount (₹)</label>
                  <input
                    type="number"
                    value={form.totalAmount ?? 0}
                    onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Owner Notes</label>
                <input
                  type="text"
                  value={form.deliveryNotes || ""}
                  onChange={(e) => setForm({ ...form, deliveryNotes: e.target.value })}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {target.type === "rider" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName || ""}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone *</label>
                  <input
                    type="text"
                    required
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Vehicle Type</label>
                  <select
                    value={form.vehicleType || "ev_scooter"}
                    onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                    className={inputClass}
                  >
                    <option value="ev_scooter">EV Scooter</option>
                    <option value="bike">Bike</option>
                    <option value="bicycle">Bicycle</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Vehicle Number</label>
                  <input
                    type="text"
                    value={form.vehicleNumber || ""}
                    onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Pending Balance (₹)</label>
                  <input
                    type="number"
                    value={form.pendingBalance ?? 0}
                    onChange={(e) => setForm({ ...form, pendingBalance: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Driving License</label>
                  <input
                    type="text"
                    value={form.drivingLicense || ""}
                    onChange={(e) => setForm({ ...form, drivingLicense: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Deliveries Completed</label>
                  <input
                    type="number"
                    value={form.totalDeliveries ?? 0}
                    onChange={(e) => setForm({ ...form, totalDeliveries: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isOnline)}
                    onChange={(e) => setForm({ ...form, isOnline: e.target.checked })}
                  />
                  <span>Online for Dispatch</span>
                </label>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isVerified)}
                    onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
                  />
                  <span>KYC Verified</span>
                </label>
              </div>
            </>
          )}

          {target.type === "user" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName || ""}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone *</label>
                  <input
                    type="text"
                    required
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  value={form.email || ""}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Directory Role</label>
                  <select
                    value={form.role || "customer"}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className={inputClass}
                  >
                    <option value="customer">customer</option>
                    <option value="supplier">supplier</option>
                    <option value="delivery">delivery</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Account Status</label>
                  <select
                    value={form.status || "active"}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="active">active</option>
                    <option value="suspended">suspended</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {target.type === "penalty" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Penalty Amount (₹)</label>
                  <input
                    type="number"
                    value={form.amount ?? 20}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="applied">applied</option>
                    <option value="disputed">disputed</option>
                    <option value="waived">waived</option>
                    <option value="settled">settled</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={labelClass}>Reason</label>
                <input
                  type="text"
                  value={form.reason || ""}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Dispute Notes</label>
                <input
                  type="text"
                  value={form.disputeReason || ""}
                  onChange={(e) => setForm({ ...form, disputeReason: e.target.value })}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {target.type === "complaint" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Ticket Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="open">open</option>
                    <option value="under_review">under_review</option>
                    <option value="resolved">resolved</option>
                    <option value="rejected">rejected</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Subject</label>
                  <input
                    type="text"
                    value={form.subject || ""}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Resolution Notes</label>
                <textarea
                  rows={3}
                  value={form.resolutionNotes || ""}
                  onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
                  placeholder="Enter official resolution summary..."
                  className={inputClass}
                />
              </div>
            </>
          )}

          {target.type === "serviceArea" && (
            <>
              <div>
                <label className={labelClass}>Hub Name *</label>
                <input
                  type="text"
                  required
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Jubilee Hills Hub"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>City *</label>
                  <input
                    type="text"
                    required
                    value={form.city || ""}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>State *</label>
                  <input
                    type="text"
                    required
                    value={form.state || ""}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>PIN Code *</label>
                  <input
                    type="text"
                    required
                    value={form.pinCode || ""}
                    onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className={labelClass}>Lat</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.centerLat ?? 17.44}
                    onChange={(e) => setForm({ ...form, centerLat: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Lng</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.centerLng ?? 78.39}
                    onChange={(e) => setForm({ ...form, centerLng: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Radius (km)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.radiusKm ?? 5}
                    onChange={(e) => setForm({ ...form, radiusKm: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>ETA (mins)</label>
                  <input
                    type="number"
                    value={form.maxDeliveryMins ?? 10}
                    onChange={(e) => setForm({ ...form, maxDeliveryMins: Number(e.target.value) })}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isActive)}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Service Area Active</span>
              </label>
            </>
          )}

          <div className="pt-3 border-t border-[#E4E7EC] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E4E7EC] bg-white text-[#475467] font-medium hover:bg-[#F6F7F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] font-semibold cursor-pointer"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
