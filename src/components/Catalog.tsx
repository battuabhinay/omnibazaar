import React, { useEffect, useState } from "react";
import type { AppLanguage } from "../lib/i18n";
import { translateCategory, translateSubcategory } from "../lib/teluguCatalog";
import type { Category, Product } from "../types/marketplace";

interface Props {
  title: string;
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  items: Product[];
  renderCard: (product: Product) => React.ReactNode;
  buyAgainIds: string[];
  browsing: boolean;
  language?: AppLanguage;
}

const PAGE = 24;
const off = (p: Product) => (p.mrp > p.price ? (p.mrp - p.price) / p.mrp : 0);

export const Catalog: React.FC<Props> = ({ title, categories, selectedCategoryId, onSelectCategory, items, renderCard, buyAgainIds, browsing, language = "en" }) => {
  const te = language === "te";
  const [sub, setSub] = useState("");
  const [sort, setSort] = useState("featured");
  const [offersOnly, setOffersOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => setSub(""), [selectedCategoryId]);
  useEffect(() => setLimit(PAGE), [selectedCategoryId, sub, sort, offersOnly]);

  const active = categories.filter((c) => c.isActive).sort((a, b) => a.displayOrder - b.displayOrder);
  const subs = active.find((c) => c.id === selectedCategoryId)?.subcategories ?? [];
  const shown = items.filter((p) => (!sub || p.subcategoryId === sub) && (!offersOnly || off(p) > 0));
  if (sort === "low") shown.sort((a, b) => a.price - b.price);
  if (sort === "high") shown.sort((a, b) => b.price - a.price);
  if (sort === "off") shown.sort((a, b) => off(b) - off(a));

  const shelves = [
    { name: te ? "మళ్ళీ కొనండి" : "Buy again", list: items.filter((p) => buyAgainIds.includes(p.id)) },
    { name: te ? "నేటి ఆఫర్లు" : "Today’s offers", list: items.filter((p) => off(p) >= 0.15).sort((a, b) => off(b) - off(a)) },
    { name: te ? "₹99 లోపు వస్తువులు" : "Under ₹99", list: items.filter((p) => p.price <= 99) },
  ].filter((s) => s.list.length > 0);

  const chip = (on: boolean) =>
    `shrink-0 px-3.5 py-2 rounded-lg border text-sm text-left cursor-pointer ${
      on ? "bg-[#14284B] border-[#14284B] text-white font-semibold" : "bg-white border-[#E4E7EC] text-[#111A2E] hover:border-[#14284B]"
    }`;

  return (
    <section id="catalog-products" className="pt-4 border-t border-[#E4E7EC] md:grid md:grid-cols-[210px_1fr] md:gap-6">
      <nav aria-label="Categories" className="flex md:flex-col gap-2 overflow-x-auto pb-3 md:pb-0 md:self-start md:sticky md:top-24 md:max-h-[75vh] md:overflow-y-auto">
        <button type="button" className={chip(!selectedCategoryId)} onClick={() => onSelectCategory(null)}>
          {te ? "అన్ని వస్తువులు" : "All products"}
        </button>
        {active.map((c) => (
          <button type="button" key={c.id} className={chip(c.id === selectedCategoryId)} onClick={() => onSelectCategory(c.id)}>
            {translateCategory(c.name, language)}
          </button>
        ))}
      </nav>

      <div className="min-w-0">
        {browsing && !selectedCategoryId && shelves.map((shelf) => (
          <div key={shelf.name} className="mb-7">
            <h2 className="text-lg sm:text-xl font-bold text-[#111A2E] mb-3">{shelf.name}</h2>
            <div className="flex gap-3 overflow-x-auto snap-x pb-2">
              {shelf.list.slice(0, 10).map((p) => (
                <div key={p.id} className="w-44 sm:w-52 shrink-0 snap-start grid">{renderCard(p)}</div>
              ))}
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-xl sm:text-2xl font-semibold text-[#111A2E]">
            {title} <span className="text-sm font-normal text-[#667085]">{shown.length} {te ? "వస్తువులు" : "items"}</span>
          </h2>
          <div className="flex items-center gap-4 text-sm">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={offersOnly} onChange={(e) => setOffersOnly(e.target.checked)} />
              {te ? "ఆఫర్లు మాత్రమే" : "Offers only"}
            </label>
            <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)} className="bg-white border border-[#E4E7EC] rounded-lg px-2 py-1.5">
              <option value="featured">{te ? "ప్రత్యేక క్రమం" : "Featured"}</option>
              <option value="low">{te ? "ధర: తక్కువ నుండి ఎక్కువ" : "Price: low to high"}</option>
              <option value="high">{te ? "ధర: ఎక్కువ నుండి తక్కువ" : "Price: high to low"}</option>
              <option value="off">{te ? "అత్యధిక తగ్గింపు" : "Biggest discount"}</option>
            </select>
          </div>
        </div>

        {subs.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-3">
            {["", ...subs].map((s) => (
              <button type="button" key={s || "all"} className={chip(s === sub)} onClick={() => setSub(s)}>
                {s ? translateSubcategory(s, language) : te ? "అన్నీ" : "All"}
              </button>
            ))}
          </div>
        )}

        {shown.length === 0 ? (
          <p className="p-10 text-center bg-white rounded-xl border border-[#E4E7EC] text-sm text-[#667085]">
            {te
              ? "ఈ శోధనకు వస్తువులు లభించలేదు. మరొక వర్గాన్ని ఎంచుకోండి లేదా శోధనను మార్చండి."
              : "Nothing here yet. Choose another category, clear the search, or turn off “Offers only”."}
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">{shown.slice(0, limit).map(renderCard)}</div>
        )}

        {shown.length > limit && (
          <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-5 w-full py-3 rounded-lg border border-[#14284B] text-[#14284B] font-semibold cursor-pointer">
            Show more products
          </button>
        )}
      </div>
    </section>
  );
};
