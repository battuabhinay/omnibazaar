import React from "react";
import { Plus, Minus, Heart, Check } from "lucide-react";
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
}) => {
  const [imgError, setImgError] = React.useState(false);

  const discountPercent =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  const hasValidImage = Boolean(product.imageUrls[0]) && !imgError;

  return (
    <article className="group bg-white rounded-xl border border-[#E7E0D3] hover:border-[#B5893A]/70 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out flex flex-col justify-between overflow-hidden relative">
      {/* Product Imagery */}
      <div
        className="relative aspect-4/3 bg-[#F5F1E9] overflow-hidden cursor-pointer"
        onClick={() => onViewDetails(product)}
      >
        {hasValidImage ? (
          <img
            src={product.imageUrls[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover hover-touch-motion"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#F5F1E9] text-[#0B3B2E] px-3 text-center gap-1">
            <span className="text-[10px] uppercase tracking-widest text-[#7A7369] font-medium">
              {product.brand}
            </span>
            <span className="font-serif text-sm font-semibold leading-snug line-clamp-2">
              {product.name}
            </span>
          </div>
        )}

        {/* Single Restrained Savings Label */}
        {discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-[#171513]/85 text-[#E8CF96] text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded shadow-xs">
            {discountPercent}% Off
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
                : "bg-white/90 text-[#544F48] border-[#E7E0D3] hover:text-rose-600 hover:bg-white shadow-xs"
            }`}
          >
            <Heart
              key={isFavorite ? "fav-on" : "fav-off"}
              className={`w-4 h-4 animate-pop ${isFavorite ? "fill-current" : ""}`}
            />
          </button>
        )}

        {product.availableStock <= 0 && (
          <div className="absolute inset-0 bg-[#FAF7F2]/85 backdrop-blur-xs flex items-center justify-center text-xs font-semibold text-rose-800">
            Out of Stock
          </div>
        )}
      </div>

      {/* Editorial Product Content */}
      <div className="p-3 sm:p-4 flex flex-col justify-between flex-1 min-w-0">
        <div className="min-w-0">
          {/* Clean Unboxed Metadata */}
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#7A7369] mb-1 truncate">
            <span className="uppercase tracking-wider font-medium text-[#544F48] truncate">
              {product.brand}
            </span>
            {supplierName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate text-[#0B3B2E]">{supplierName}</span>
              </>
            )}
          </div>

          <h3
            onClick={() => onViewDetails(product)}
            className="text-xs sm:text-sm font-semibold text-[#171513] line-clamp-2 cursor-pointer hover:text-[#0B3B2E] transition-colors leading-snug"
          >
            {product.name}
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-1.5 min-w-0">
            <p className="text-[11px] sm:text-xs text-[#7A7369] truncate">{product.unit}</p>
            {onTogglePickForOrder && product.availableStock > 0 && (
              <button
                type="button"
                onClick={() => onTogglePickForOrder(product)}
                className={`text-[10px] sm:text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isPickedForOrder
                    ? "text-[#0B3B2E] font-semibold"
                    : "text-[#7A7369] hover:text-[#0B3B2E] underline underline-offset-2"
                }`}
                title="Pick item to compare shops and find lowest price"
              >
                {isPickedForOrder && <Check className="w-3 h-3 text-[#0B3B2E]" />}
                <span>{isPickedForOrder ? "In List" : "+ Compare"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Price & Action */}
        <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#EFEAE0] flex flex-col items-stretch gap-2 md:flex-row md:items-center md:justify-between md:gap-2">
          <div className="min-w-0 flex items-baseline gap-1.5 flex-wrap md:flex-col md:items-start md:gap-0">
            <span className="text-sm sm:text-base font-bold text-[#171513] font-mono tabular-nums leading-tight">
              ₹{product.price}
            </span>
            {discountPercent > 0 && (
              <span className="text-[11px] text-[#9C9488] line-through font-mono tabular-nums leading-tight">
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
                  ? "bg-[#F3EDE2] text-[#9C9488] cursor-not-allowed"
                  : "bg-[#FAF7F2] text-[#0B3B2E] hover:bg-[#0B3B2E] hover:text-[#FAF7F2] border border-[#0B3B2E]/30 shadow-2xs"
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add</span>
            </button>
          ) : (
            <div className="w-full md:w-auto flex items-center justify-between md:justify-center gap-1 bg-[#0B3B2E] text-[#FAF7F2] rounded-lg p-0.5 shrink-0 shadow-2xs">
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, cartQuantity - 1)}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#145241] active:scale-90 transition-all cursor-pointer shrink-0"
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
                className={`w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#145241] active:scale-90 transition-all cursor-pointer shrink-0 ${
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
