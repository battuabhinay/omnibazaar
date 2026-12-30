import React, { useState } from "react";
import { ShoppingBag, Layers } from "lucide-react";
import { t, type AppLanguage } from "../lib/i18n";
import { translateCategory, translateSubcategory } from "../lib/teluguCatalog";
import type { Category } from "../types/marketplace";

interface CategoryGridProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  layout?: "carousel" | "grid";
  allEssentialsImageUrl?: string;
  language?: AppLanguage;
}

export const CategoryGrid: React.FC<CategoryGridProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  layout = "carousel",
  allEssentialsImageUrl = "/src/assets/images/hero_marketplace_showcase_1798112285958.jpg",
  language = "en",
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const activeCategories = categories.filter((cat) => cat.isActive !== false);

  return (
    <section className="py-1">
      <div className="flex items-baseline justify-between mb-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-[#111A2E] tracking-tight">
            {t(language, "curatedDepartments")}
          </h2>
          <span className="text-xs text-[#667085]">· {activeCategories.length} collections</span>
        </div>
        {selectedCategoryId && (
          <button
            onClick={() => onSelectCategory(null)}
            className="text-xs font-medium text-[#14284B] hover:text-[#D4560F] underline underline-offset-4 cursor-pointer transition-colors"
          >
            {t(language, "viewAllDepartments")}
          </button>
        )}
      </div>

      <div
        className={
          layout === "grid"
            ? "grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4"
            : "flex items-stretch gap-3.5 overflow-x-auto pb-2 scrollbar-none snap-x"
        }
      >
        {/* All Collections Card */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`${
            layout === "grid" ? "w-full" : "w-36 shrink-0 snap-start"
          } group rounded-xl overflow-hidden border text-left transition-all duration-200 cursor-pointer flex flex-col bg-white ${
            selectedCategoryId === null
              ? "border-[#14284B] ring-1 ring-[#14284B]/20"
              : "border-[#E4E7EC] hover:border-[#D4560F]/70"
          }`}
        >
          <div className="h-24 w-full overflow-hidden relative bg-[#111A2E]">
            <img
              src={allEssentialsImageUrl}
              alt="All Departments"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            <div className="absolute bottom-2 left-2.5 text-[#F4EFE6]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="p-3 flex-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#111A2E] leading-tight">
              {t(language, "allEssentials")}
            </span>
          </div>
        </button>

        {/* Visual Photo Category Cards */}
        {activeCategories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;
          const imgFailed = Boolean(failedImages[cat.id]);
          const size = cat.buttonSize || "md";
          const widthClass =
            layout === "grid"
              ? "w-full"
              : size === "sm"
              ? "w-28 shrink-0 snap-start"
              : size === "lg"
              ? "w-44 shrink-0 snap-start"
              : "w-36 shrink-0 snap-start";
          const imgHeightClass =
            size === "sm" ? "h-16" : size === "lg" ? "h-32" : "h-24";
          const padClass = size === "sm" ? "p-2" : size === "lg" ? "p-3.5" : "p-3";
          const customCardStyle: React.CSSProperties = {
            ...(cat.bgColor ? { backgroundColor: cat.bgColor } : {}),
            ...(cat.borderColor && !isSelected ? { borderColor: cat.borderColor } : {}),
          };
          const customTextStyle: React.CSSProperties = cat.textColor
            ? { color: cat.textColor }
            : {};

          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(isSelected ? null : cat.id)}
              style={customCardStyle}
              className={`${widthClass} group rounded-xl overflow-hidden border text-left transition-all duration-200 cursor-pointer flex flex-col bg-white ${
                isSelected
                  ? "border-[#14284B] ring-1 ring-[#14284B]/20"
                  : "border-[#E4E7EC] hover:border-[#D4560F]/70"
              }`}
            >
              <div className={`${imgHeightClass} w-full overflow-hidden relative bg-[#F2F4F7]`}>
                {!imgFailed && cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [cat.id]: true }))
                    }
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F2F4F7] text-[#14284B]">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                )}
                {cat.discountText && cat.discountText.trim() && (
                  <span
                    style={{ backgroundColor: cat.discountBgColor || "#D4560F" }}
                    className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-sm leading-tight"
                  >
                    {cat.discountText.trim()}
                  </span>
                )}
              </div>
              <div className={`${padClass} flex-1 flex flex-col justify-between gap-1`}>
                <span
                  style={customTextStyle}
                  className={`${size === "lg" ? "text-sm" : size === "sm" ? "text-[11px]" : "text-xs"} leading-snug line-clamp-1 ${
                    isSelected ? "font-semibold text-[#14284B]" : "font-medium text-[#111A2E]"
                  }`}
                >
                  {translateCategory(cat.name, language)}
                </span>
                {layout === "grid" && cat.subcategories && cat.subcategories.length > 0 && (
                  <span
                    style={cat.textColor ? { color: cat.textColor, opacity: 0.75 } : undefined}
                    className="text-[11px] text-[#667085] truncate"
                  >
                    {cat.subcategories.slice(0, 2).map((s) => translateSubcategory(s, language)).join(" · ")}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
