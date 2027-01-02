import React from "react";
import { Plus, Minus, X, FileCheck, Heart, Rotate3d } from "lucide-react";
import type { AppLanguage } from "../lib/i18n";
import { translateProductName, translateUnit, translateDescription } from "../lib/teluguCatalog";
import type { Product, SupplierProfile } from "../types/marketplace";

interface ProductDetailModalProps {
  product: Product | null;
  supplier?: SupplierProfile;
  cartQuantity: number;
  isFavoriteProduct?: boolean;
  isFavoriteSupplier?: boolean;
  onToggleFavoriteProduct?: (productId: string) => void;
  onToggleFavoriteSupplier?: (supplierId: string) => void;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  language?: AppLanguage;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  supplier,
  cartQuantity,
  isFavoriteProduct = false,
  isFavoriteSupplier = false,
  onToggleFavoriteProduct,
  onToggleFavoriteSupplier,
  onClose,
  onAddToCart,
  onUpdateQuantity,
  language = "en",
}) => {
  const te = language === "te";
  const [imgError, setImgError] = React.useState(false);
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [isSpinning3d, setIsSpinning3d] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
    setIsSpinning3d(false);
  }, [product?.id]);

  React.useEffect(() => {
    if (!isSpinning3d) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      setTilt({
        rx: Math.sin(t * 1.6) * 8,
        ry: Math.sin(t * 1.1) * 24,
        gx: 50 + Math.sin(t * 1.1) * 35,
        gy: 45 + Math.cos(t * 1.6) * 20,
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isSpinning3d]);

  if (!product) return null;

  // Always show a single clean product image (no duplicate thumbnails)
  const activeImage = product.imageUrls.find(Boolean) || "";
  const isPackagedPhoto = Boolean(
    product.barcode || activeImage.includes("openfoodfacts.org")
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSpinning3d) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setTilt({
      rx: (0.5 - py) * 22,
      ry: (px - 0.5) * 26,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handlePointerLeave = () => {
    if (isSpinning3d) return;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const discountPercent =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  const displayName = translateProductName(product.name, language);
  const displayUnit = translateUnit(product.netQuantity || product.unit, language);
  const displayDescription = translateDescription(product, language);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101815]/70 backdrop-blur-xs animate-backdrop-in">
      <div className="bg-[#F6F7F9] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-[#E4E7EC] max-h-[90vh] flex flex-col animate-modal-in">
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E4E7EC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#667085] min-w-0 truncate">
            <span className="font-semibold uppercase tracking-wider text-[#14284B] truncate">
              {product.brand}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium truncate">{displayUnit}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onToggleFavoriteProduct && (
              <button
                type="button"
                onClick={() => onToggleFavoriteProduct(product.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition-all active:scale-95 ${
                  isFavoriteProduct
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-[#F6F7F9] text-[#36322D] border-[#E4E7EC] hover:text-rose-600 hover:bg-white"
                }`}
              >
                <Heart
                  key={isFavoriteProduct ? "fav" : "unfav"}
                  className={`w-3.5 h-3.5 ${isFavoriteProduct ? "fill-current animate-pop" : ""}`}
                />
                <span>{isFavoriteProduct ? "Saved" : "Save"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-[#667085] hover:text-[#111A2E] p-1.5 rounded-lg hover:bg-[#F6F7F9] transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 bg-white">
          {/* Top visual & Purchase summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Interactive 3D Single Product Stage */}
            <div className="space-y-2">
              <div
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                style={{ perspective: "950px" }}
                className={`aspect-square rounded-2xl border border-[#E4E7EC] overflow-hidden relative flex items-center justify-center select-none touch-none ${
                  isPackagedPhoto
                    ? "bg-gradient-to-br from-white via-[#FAFBFD] to-[#F1F5F9] p-5 sm:p-7 shadow-sm"
                    : "bg-gradient-to-br from-[#F8F9FB] to-[#EEF2F6]"
                }`}
              >
                {activeImage && !imgError ? (
                  <div
                    style={{
                      transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${
                        tilt.rx || tilt.ry ? 1.05 : 1
                      })`,
                      transformStyle: "preserve-3d",
                      transition: isSpinning3d
                        ? "none"
                        : "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                    className="w-full h-full flex items-center justify-center relative will-change-transform"
                  >
                    <img
                      src={activeImage}
                      alt={product.name}
                      draggable={false}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      style={{ transform: "translateZ(26px)" }}
                      className={
                        isPackagedPhoto
                          ? "w-full h-full object-contain drop-shadow-[0_18px_24px_rgba(17,26,46,0.18)]"
                          : "w-full h-full object-cover rounded-xl shadow-[0_18px_24px_rgba(17,26,46,0.2)]"
                      }
                    />
                    {/* Dynamic 3D specular gloss sheen */}
                    <div
                      aria-hidden="true"
                      style={{
                        background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.45), transparent 58%)`,
                      }}
                      className="pointer-events-none absolute inset-0 rounded-xl opacity-70"
                    />
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F2F4F7] text-[#14284B] font-serif text-lg font-semibold px-4 text-center">
                    {product.name}
                  </div>
                )}

                {discountPercent > 0 && (
                  <div className="absolute top-3 left-3 bg-[#111A2E]/85 text-[#FFC59A] text-[11px] font-semibold px-2.5 py-0.5 rounded z-10">
                    {discountPercent}% Off
                  </div>
                )}

                {/* 3D Interactive Toggle Button */}
                {activeImage && !imgError && (
                  <button
                    type="button"
                    onClick={() => setIsSpinning3d((prev) => !prev)}
                    className={`absolute bottom-3 right-3 px-2.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer border shadow-sm transition-all z-10 ${
                      isSpinning3d
                        ? "bg-[#14284B] text-white border-[#14284B]"
                        : "bg-white/95 text-[#14284B] border-[#E4E7EC] hover:bg-[#14284B] hover:text-white"
                    }`}
                  >
                    <Rotate3d className={`w-3.5 h-3.5 ${isSpinning3d ? "animate-spin" : ""}`} />
                    <span>{isSpinning3d ? "Stop 3D" : "3D View"}</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#667085] text-center">
                {te
                  ? "3D లో చూడటానికి చిత్రంపై కదిలించండి లేదా 3D View నొక్కండి"
                  : "Move or drag across the image for 3D tilt, or tap 3D View"}
              </p>
            </div>

            {/* Price & Contiguous Purchase Box */}
            <div className="flex flex-col justify-between h-full space-y-4">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#111A2E] leading-snug">
                  {displayName}
                </h2>
                <p className="text-xs text-[#667085] mt-1 font-mono tabular-nums">
                  {te ? "నికర పరిమాణం:" : "Net Wt:"} {displayUnit}
                </p>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-2xl font-bold text-[#111A2E] font-mono tabular-nums">
                    ₹{product.price}
                  </span>
                  {discountPercent > 0 && (
                    <span className="text-sm text-[#98A2B3] line-through font-mono tabular-nums">
                      MRP ₹{product.mrp}
                    </span>
                  )}
                </div>
                {discountPercent > 0 && (
                  <p className="text-[11px] text-[#14284B] font-medium mt-0.5">
                    Save ₹{product.mrp - product.price} · Inclusive of all taxes
                  </p>
                )}
                {discountPercent <= 0 && (
                  <p className="text-[11px] text-[#667085] mt-0.5">
                    Inclusive of all taxes
                  </p>
                )}
              </div>

              {/* Fulfilled by local store */}
              {supplier && (
                <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] text-xs space-y-1.5">
                  <div className="font-semibold text-[#111A2E] flex items-center justify-between gap-2">
                    <span>Fulfilled by {supplier.shopName}</span>
                    <span className="text-[#14284B] font-semibold shrink-0 font-mono tabular-nums text-[11px]">5–10 min</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-[#667085] truncate">
                      {supplier.address}, {supplier.city}
                    </p>
                    {onToggleFavoriteSupplier && (
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteSupplier(supplier.id)}
                        className={`text-[11px] font-medium flex items-center gap-1 cursor-pointer shrink-0 transition-transform active:scale-110 ${
                          isFavoriteSupplier ? "text-rose-600" : "text-[#667085] hover:text-rose-600"
                        }`}
                      >
                        <Heart key={isFavoriteSupplier ? "fav-on" : "fav-off"} className={`w-3.5 h-3.5 animate-pop ${isFavoriteSupplier ? "fill-current" : ""}`} />
                        <span>{isFavoriteSupplier ? "Saved" : "Save Shop"}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Stock status & Action */}
              <div>
                {product.availableStock > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#14284B] font-medium">
                      {te ? "స్టాక్‌లో ఉంది ·" : "In Stock ·"}{" "}
                      <span className="font-mono tabular-nums">{product.availableStock}</span>{" "}
                      {te ? "యూనిట్లు అందుబాటులో ఉన్నాయి" : "units available"}
                    </p>
                    {cartQuantity === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="w-full py-3 px-4 rounded-xl text-xs font-semibold tracking-wide bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.98] text-[#F6F7F9] shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Plus className="w-4 h-4 text-[#FF8A3D]" />
                        <span>{te ? "బాస్కెట్‌లో చేర్చండి" : "Add to Basket"}</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between bg-[#14284B] text-[#F6F7F9] rounded-xl p-1.5 shadow-sm">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, cartQuantity - 1)}
                          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#213B6B] active:scale-90 transition-all cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span key={cartQuantity} className="text-sm font-semibold font-mono tabular-nums animate-pop">
                          {cartQuantity} {te ? "బాస్కెట్‌లో" : "in basket"}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, cartQuantity + 1)}
                          disabled={cartQuantity >= product.availableStock}
                          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#213B6B] active:scale-90 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold text-center border border-rose-200">
                    {te ? "ప్రస్తుతం ఈ షాప్‌లో స్టాక్ లేదు" : "Currently Out of Stock at this store"}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="pt-2 border-t border-[#EEF0F4]">
            <h3 className="text-xs font-semibold text-[#111A2E] uppercase tracking-wider mb-1.5">
              {te ? "వస్తువు వివరాలు" : "Product Overview"}
            </h3>
            <p className="text-xs text-[#475467] leading-relaxed">
              {displayDescription}
            </p>
          </div>

          {/* Classic Ingredients & Nutrition Facts (per 100g) */}
          {(product.ingredients || product.nutrition) && (
            <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#E4E7EC] space-y-3">
              {product.nutrition && (
                <div>
                  <h3 className="text-xs font-semibold text-[#111A2E] uppercase tracking-wider mb-2">
                    {te ? "పోషక విలువలు (100 గ్రాములకు)" : "Nutrition Facts (per 100g)"}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 bg-white rounded-lg border border-[#E4E7EC] text-center">
                      <span className="text-[10px] uppercase tracking-wider text-[#667085] block">
                        {te ? "శక్తి" : "Energy"}
                      </span>
                      <span className="font-bold font-mono text-[#14284B] text-sm">
                        {product.nutrition.energyKcal != null ? `${product.nutrition.energyKcal} kcal` : "—"}
                      </span>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-[#E4E7EC] text-center">
                      <span className="text-[10px] uppercase tracking-wider text-[#667085] block">
                        {te ? "ప్రోటీన్" : "Protein"}
                      </span>
                      <span className="font-bold font-mono text-[#14284B] text-sm">
                        {product.nutrition.proteinG != null ? `${product.nutrition.proteinG} g` : "—"}
                      </span>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-[#E4E7EC] text-center">
                      <span className="text-[10px] uppercase tracking-wider text-[#667085] block">
                        {te ? "కార్బ్స్" : "Carbs"}
                      </span>
                      <span className="font-bold font-mono text-[#14284B] text-sm">
                        {product.nutrition.carbsG != null ? `${product.nutrition.carbsG} g` : "—"}
                      </span>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-[#E4E7EC] text-center">
                      <span className="text-[10px] uppercase tracking-wider text-[#667085] block">
                        {te ? "కొవ్వు" : "Fat"}
                      </span>
                      <span className="font-bold font-mono text-[#14284B] text-sm">
                        {product.nutrition.fatG != null ? `${product.nutrition.fatG} g` : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {product.ingredients && (
                <div>
                  <h3 className="text-xs font-semibold text-[#111A2E] uppercase tracking-wider mb-1">
                    {te ? "పదార్థాలు" : "Ingredients"}
                  </h3>
                  <p className="text-xs text-[#475467] leading-relaxed">
                    {product.ingredients}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Legal Metrology & Regulatory Declarations (India E-Commerce Rules 2020) */}
          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#E4E7EC] space-y-3">
            <h3 className="text-xs font-semibold text-[#111A2E] uppercase tracking-wider flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-[#14284B]" />
              {te ? "నియమ నిబంధనలు & వివరాలు" : "Legal Metrology & Regulatory Declarations"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-white rounded-lg border border-[#EEF0F4]">
                <span className="text-[#667085] block text-[11px]">{te ? "తయారీ దేశం" : "Country of Origin"}</span>
                <span className="font-semibold text-[#111A2E]">{te ? "భారతదేశం" : product.countryOfOrigin || "India"}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-[#EEF0F4]">
                <span className="text-[#667085] block text-[11px]">{te ? "అనుమతి సంఖ్య" : "Compliance Reference"}</span>
                <span className="font-semibold text-[#111A2E] font-mono tabular-nums">
                  {product.fssaiLicense || supplier?.fssaiNumber || "Standard Compliance"}
                </span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-[#EEF0F4]">
                <span className="text-[#667085] block text-[11px]">{te ? "నికర పరిమాణం" : "Net Quantity"}</span>
                <span className="font-semibold text-[#111A2E]">{displayUnit}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-[#EEF0F4]">
                <span className="text-[#667085] block text-[11px]">{te ? "విక్రయదారుడు" : "Marketed By"}</span>
                <span className="font-semibold text-[#111A2E]">
                  {supplier?.shopName || "Omnibazaar Partner Merchant"}
                </span>
              </div>
              {product.barcode && (
                <div className="p-2.5 bg-white rounded-lg border border-[#EEF0F4] sm:col-span-2 flex items-center justify-between gap-2">
                  <span className="text-[#667085] text-[11px]">{te ? "బార్‌కోడ్ (EAN)" : "Barcode (EAN)"}</span>
                  <span className="font-semibold text-[#111A2E] font-mono tabular-nums text-[11px]">
                    {product.barcode}
                  </span>
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#667085] leading-relaxed">
              Per Consumer Protection (E-Commerce) Rules 2020, every product is stored in temperature-regulated facilities and packed in sealed tamper-evident pouches prior to 5–10 min dispatch.
              {product.sourceAttribution ? ` Data & image source: ${product.sourceAttribution}.` : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
