import React from "react";
import { Plus, Minus, Heart, Check } from "lucide-react";
import { t, type AppLanguage } from "../lib/i18n";
import { translateProductName, translateUnit } from "../lib/teluguCatalog";
import type { Product } from "../types/marketplace";

interface ProductCardProps {
  product: Product;
  supplierName?: string;
  cartQuantity: number;
  isFavorite?: boolean;
  isPickedForOrder?: boolean;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  onToggleFavorite?: (productId: string) => void;
  onTogglePickForOrder?: (product: Product) => void;
  language?: AppLanguage;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  supplierName,
  cartQuantity,
  isFavorite = false,
  isPickedForOrder = false,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onToggleFavorite,
  onTogglePickForOrder,
  language = "en",
}) => {
  const [imgError, setImgError] = React.useState(false);
  const displayName = translateProductName(product.name, language);
  const displayUnit = translateUnit(product.unit, language);

  const discountPercent =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  const hasValidImage = Boolean(product.imageUrls[0]) && !imgError;
  const isPackagedPhoto = Boolean(
    product.barcode || product.imageUrls[0]?.includes("openfoodfacts.org")
  );

  return (
    <article className="group bg-white rounded-xl border border-[#E4E7EC] hover:border-[#D4560F]/70 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out flex flex-col justify-between overflow-hidden relative">
      {/* Product Imagery (Blinkit-style clean white studio tile for packaged items) */}
      <div
        className={`relative overflow-hidden cursor-pointer flex items-center justify-center ${
          isPackagedPhoto
            ? "aspect-square bg-white p-3 sm:p-4 border-b border-[#F2F4F7]"
            : "aspect-square bg-[#F8F9FB]"
        }`}
        onClick={() => onViewDetails(product)}
      >
        {hasValidImage ? (
          <img
            src={product.imageUrls[0]}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={
              isPackagedPhoto
                ? "w-full h-full object-contain rounded-md drop-shadow-[0_4px_10px_rgba(17,26,46,0.08)] group-hover:scale-105 transition-transform duration-300 ease-out"
                : "w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
            }
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#F2F4F7] text-[#14284B] px-3 text-center gap-1">
            <span className="text-[10px] uppercase tracking-widest text-[#667085] font-medium">
              {product.brand}
            </span>
            <span className="font-serif text-sm font-semibold leading-snug line-clamp-2">
              {displayName}
            </span>
          </div>
        )}

        {/* Single Restrained Savings Label */}
        {discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-[#111A2E]/85 text-[#FFC59A] text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded shadow-xs">
            {discountPercent}% {language === "te" ? "తగ్గింపు" : "Off"}
          </span>
        )}

        {/* Favorite Heart Toggle */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(product.id);
            }}
            aria-label={isFavorite ? `Remove ${product.name} from favorites` : `Save ${product.name} to favorites`}
            title={isFavorite ? "Remove from Favorite Items" : "Add to Favorite Items"}
            className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-125 duration-200 cursor-pointer border ${
              isFavorite
                ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                : "bg-white/90 text-[#475467] border-[#E4E7EC] hover:text-rose-600 hover:bg-white shadow-xs"
            }`}
          >
            <Heart
              key={isFavorite ? "fav-on" : "fav-off"}
              className={`w-4 h-4 animate-pop ${isFavorite ? "fill-current" : ""}`}
            />
          </button>
        )}

        {product.availableStock <= 0 && (
          <div className="absolute inset-0 bg-[#F6F7F9]/85 backdrop-blur-xs flex items-center justify-center text-xs font-semibold text-rose-800">
            {t(language, "outOfStock")}
          </div>
        )}
      </div>

      {/* Editorial Product Content */}
      <div className="p-3 sm:p-4 flex flex-col justify-between flex-1 min-w-0">
        <div className="min-w-0">
          {/* Clean Unboxed Metadata */}
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#667085] mb-1 truncate">
            <span className="uppercase tracking-wider font-medium text-[#475467] truncate">
              {product.brand}
            </span>
            {supplierName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate text-[#14284B]">{supplierName}</span>
              </>
            )}
          </div>

          <h3
            onClick={() => onViewDetails(product)}
            className="text-xs sm:text-sm font-semibold text-[#111A2E] line-clamp-2 cursor-pointer hover:text-[#14284B] transition-colors leading-snug"
          >
            {displayName}
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-1.5 min-w-0">
            <p className="text-[11px] sm:text-xs text-[#667085] truncate">{displayUnit}</p>
            {onTogglePickForOrder && product.availableStock > 0 && (
              <button
                type="button"
                onClick={() => onTogglePickForOrder(product)}
                className={`text-[10px] sm:text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isPickedForOrder
                    ? "text-[#14284B] font-semibold"
                    : "text-[#667085] hover:text-[#14284B] underline underline-offset-2"
                }`}
                title="Pick item to compare shops and find lowest price"
              >
                {isPickedForOrder && <Check className="w-3 h-3 text-[#14284B]" />}
                <span>
                  {isPickedForOrder
                    ? language === "te"
                      ? "జాబితాలో ఉంది"
                      : "In List"
                    : language === "te"
                    ? "+ పోల్చండి"
                    : "+ Compare"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Price & Action */}
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#EEF0F4] flex flex-col items-stretch gap-2 md:flex-row md:items-center md:justify-between md:gap-2">
          <div className="min-w-0 flex items-baseline gap-1.5 flex-wrap md:flex-col md:items-start md:gap-0">
            <span className="text-sm sm:text-base font-bold text-[#111A2E] font-mono tabular-nums leading-tight">
              ₹{product.price}
            </span>
            {discountPercent > 0 && (
              <span className="text-[11px] text-[#98A2B3] line-through font-mono tabular-nums leading-tight">
                ₹{product.mrp}
              </span>
            )}
          </div>

          {cartQuantity === 0 ? (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              disabled={product.availableStock <= 0}
              className={`w-full md:w-auto justify-center px-3.5 py-2 md:py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                product.availableStock <= 0
                  ? "bg-[#EEF1F5] text-[#98A2B3] cursor-not-allowed"
                  : "bg-[#F6F7F9] text-[#14284B] hover:bg-[#14284B] hover:text-[#F6F7F9] border border-[#14284B]/30 shadow-2xs"
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{t(language, "addBtn")}</span>
            </button>
          ) : (
            <div className="w-full md:w-auto flex items-center justify-between md:justify-center gap-1 bg-[#14284B] text-[#F6F7F9] rounded-lg p-0.5 shrink-0 shadow-2xs">
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, cartQuantity - 1)}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#213B6B] active:scale-90 transition-all cursor-pointer shrink-0"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                key={cartQuantity}
                className="min-w-6 text-center text-xs font-semibold font-mono tabular-nums animate-pop"
              >
                {cartQuantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, cartQuantity + 1)}
                disabled={cartQuantity >= product.availableStock}
                className={`w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#213B6B] active:scale-90 transition-all cursor-pointer shrink-0 ${
                  cartQuantity >= product.availableStock ? "opacity-40 cursor-not-allowed" : ""
                }`}
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
