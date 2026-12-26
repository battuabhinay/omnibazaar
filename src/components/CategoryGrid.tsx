import React, { useState } from "react";
import { ShoppingBag, Layers } from "lucide-react";
import type { Category } from "../types/marketplace";

interface CategoryGridProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  layout?: "carousel" | "grid";
  allEssentialsImageUrl?: string;
}

export const CategoryGrid: React.FC<CategoryGridProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  layout = "carousel",
  allEssentialsImageUrl = "/src/assets/images/hero_marketplace_showcase_1798112285958.jpg",
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const activeCategories = categories.filter((cat) => cat.isActive !== false);

  return (
    <section className="py-1">
      <div className="flex items-baseline justify-between mb-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-[#171513] tracking-tight">
            Curated Departments
          </h2>
          <span className="text-xs text-[#7A7369]">· {activeCategories.length} collections</span>
        </div>
        {selectedCategoryId && (
          <button
            onClick={() => onSelectCategory(null)}
            className="text-xs font-medium text-[#0B3B2E] hover:text-[#B5893A] underline underline-offset-4 cursor-pointer transition-colors"
          >
            View All Departments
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
              ? "border-[#0B3B2E] ring-1 ring-[#0B3B2E]/20"
              : "border-[#E7E0D3] hover:border-[#B5893A]/70"
          }`}
        >
          <div className="h-24 w-full overflow-hidden relative bg-[#171513]">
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
            <span className="text-xs font-semibold text-[#171513] leading-tight">
              All Essentials
            </span>
          </div>
        </button>

        {/* Visual Photo Category Cards */}
        {activeCategories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;
          const imgFailed = Boolean(failedImages[cat.id]);

          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(isSelected ? null : cat.id)}
              className={`${
                layout === "grid" ? "w-full" : "w-36 shrink-0 snap-start"
              } group rounded-xl overflow-hidden border text-left transition-all duration-200 cursor-pointer flex flex-col bg-white ${
                isSelected
                  ? "border-[#0B3B2E] ring-1 ring-[#0B3B2E]/20"
                  : "border-[#E7E0D3] hover:border-[#B5893A]/70"
              }`}
            >
              <div className="h-24 w-full overflow-hidden relative bg-[#F5F1E9]">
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
                  <div className="w-full h-full flex items-center justify-center bg-[#F5F1E9] text-[#0B3B2E]">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between gap-1">
                <span
                  className={`text-xs leading-snug line-clamp-1 ${
                    isSelected ? "font-semibold text-[#0B3B2E]" : "font-medium text-[#171513]"
                  }`}
                >
                  {cat.name}
                </span>
                {layout === "grid" && cat.subcategories && cat.subcategories.length > 0 && (
                  <span className="text-[11px] text-[#7A7369] truncate">
                    {cat.subcategories.slice(0, 2).join(" · ")}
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
