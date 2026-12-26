import type { Product, SupplierProfile } from "../types/marketplace";

export interface WantedOrderItem {
  id: string;
  label: string;
  canonicalKey: string;
  unitHint?: string;
  imageUrl?: string;
}

export interface ShopMatchedItem {
  wantItem: WantedOrderItem;
  product: Product;
  price: number;
}

export interface ShopMatchEvaluation {
  supplier: SupplierProfile & {
    distanceKm?: number;
    estimatedDeliveryMins?: number;
    isDeliverable?: boolean;
  };
  matchedItems: ShopMatchedItem[];
  missingItems: WantedOrderItem[];
  matchedCount: number;
  totalWanted: number;
  allItemsAvailable: boolean;
  totalPrice: number;
}

export interface SecondaryPickupPlan {
  supplier: SupplierProfile & {
    distanceKm?: number;
    estimatedDeliveryMins?: number;
    isDeliverable?: boolean;
  };
  items: ShopMatchedItem[];
  subtotal: number;
}

export interface SmartShopRecommendation {
  bestShop: ShopMatchEvaluation | null;
  evaluations: ShopMatchEvaluation[];
  selectionReason: "all_items_lowest_price" | "majority_items_in_shop" | "single_shop_match" | "none";
  savingsVsNextBest: number;
  savingsVsHighestSameCount: number;
  secondaryFulfillment: SecondaryPickupPlan[];
  combinedProducts: Product[];
}

const STOP_WORDS = new Set(["fresh", "farm", "pack", "pcs", "pc", "with", "and", "the", "for"]);

export function normalizeProductKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function createWantedItemFromProduct(product: Product): WantedOrderItem {
  return {
    id: `want-${normalizeProductKey(product.name)}`,
    label: product.name,
    canonicalKey: normalizeProductKey(product.name),
    unitHint: product.unit,
    imageUrl: product.imageUrls?.[0],
  };
}

export function createWantedItemFromTerm(term: string): WantedOrderItem {
  const cleaned = term.trim();
  return {
    id: `want-term-${normalizeProductKey(cleaned) || Date.now()}`,
    label: cleaned,
    canonicalKey: normalizeProductKey(cleaned),
  };
}

export function parseSearchTerms(query: string): string[] {
  if (!query.includes(",")) return [];
  return query
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

function findMatchingProductInShop(
  wantItem: WantedOrderItem,
  shopProducts: Product[]
): Product | null {
  const inStock = shopProducts.filter((p) => p.isActive && p.availableStock > 0);
  if (inStock.length === 0) return null;

  // 1. Exact canonical name match (pick lowest price if store somehow has 2 variants)
  const exactMatches = inStock
    .filter((p) => normalizeProductKey(p.name) === wantItem.canonicalKey)
    .sort((a, b) => a.price - b.price);
  if (exactMatches.length > 0) return exactMatches[0];

  // 2. Token overlap match across name + brand + description
  const tokens = wantItem.canonicalKey
    .split(" ")
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  if (tokens.length === 0) {
    const rawQ = wantItem.label.toLowerCase().trim();
    const rawMatch = inStock
      .filter((p) => p.name.toLowerCase().includes(rawQ) || p.brand.toLowerCase().includes(rawQ))
      .sort((a, b) => a.price - b.price);
    return rawMatch[0] || null;
  }

  let bestProduct: Product | null = null;
  let bestScore = 0;

  for (const prod of inStock) {
    const haystack = `${normalizeProductKey(prod.name)} ${normalizeProductKey(prod.brand)} ${prod.description.toLowerCase()}`;
    const hits = tokens.filter((t) => haystack.includes(t)).length;
    const minRequired = tokens.length === 1 ? 1 : Math.ceil(tokens.length * 0.6);
    if (hits >= minRequired) {
      if (
        hits > bestScore ||
        (hits === bestScore && bestProduct && prod.price < bestProduct.price)
      ) {
        bestScore = hits;
        bestProduct = prod;
      }
    }
  }

  return bestProduct;
}

export function findBestShopForItems(
  wantItems: WantedOrderItem[],
  products: Product[],
  suppliers: Array<
    SupplierProfile & {
      distanceKm?: number;
      estimatedDeliveryMins?: number;
      isDeliverable?: boolean;
    }
  >
): SmartShopRecommendation {
  if (wantItems.length === 0 || suppliers.length === 0) {
    return {
      bestShop: null,
      evaluations: [],
      selectionReason: "none",
      savingsVsNextBest: 0,
      savingsVsHighestSameCount: 0,
      secondaryFulfillment: [],
      combinedProducts: [],
    };
  }

  const evaluations: ShopMatchEvaluation[] = suppliers.map((supplier) => {
    const shopProducts = products.filter((p) => p.supplierId === supplier.id);
    const matchedItems: ShopMatchedItem[] = [];
    const missingItems: WantedOrderItem[] = [];

    for (const wantItem of wantItems) {
      const match = findMatchingProductInShop(wantItem, shopProducts);
      if (match) {
        matchedItems.push({ wantItem, product: match, price: match.price });
      } else {
        missingItems.push(wantItem);
      }
    }

    const totalPrice = matchedItems.reduce((sum, item) => sum + item.price, 0);

    return {
      supplier,
      matchedItems,
      missingItems,
      matchedCount: matchedItems.length,
      totalWanted: wantItems.length,
      allItemsAvailable: matchedItems.length === wantItems.length,
      totalPrice,
    };
  });

  // Sort rule:
  // 1) Matched at least 1 item (and open shops before closed shops when matches exist)
  // 2) Majority of items found in that shop (highest matchedCount wins)
  // 3) If tied on item count (including all stores carrying all items), lowest total price wins
  // 4) Closest distance / highest rating
  const nonEmpty = evaluations.filter((e) => e.matchedCount > 0);
  if (nonEmpty.length === 0) {
    return {
      bestShop: null,
      evaluations,
      selectionReason: "none",
      savingsVsNextBest: 0,
      savingsVsHighestSameCount: 0,
      secondaryFulfillment: [],
      combinedProducts: [],
    };
  }

  nonEmpty.sort((a, b) => {
    if (a.supplier.isOpen !== b.supplier.isOpen) {
      return a.supplier.isOpen ? -1 : 1;
    }
    if (b.matchedCount !== a.matchedCount) {
      return b.matchedCount - a.matchedCount;
    }
    if (a.totalPrice !== b.totalPrice) {
      return a.totalPrice - b.totalPrice;
    }
    return (a.supplier.distanceKm ?? 2) - (b.supplier.distanceKm ?? 2);
  });

  const bestShop = nonEmpty[0];
  const sameCountCompetitors = nonEmpty.filter(
    (e) =>
      e.matchedCount === bestShop.matchedCount &&
      e.supplier.id !== bestShop.supplier.id &&
      e.supplier.isOpen === bestShop.supplier.isOpen
  );

  let selectionReason: SmartShopRecommendation["selectionReason"] = "single_shop_match";
  if (sameCountCompetitors.length > 0) {
    selectionReason = bestShop.allItemsAvailable
      ? "all_items_lowest_price"
      : "majority_items_in_shop";
  } else if (nonEmpty.length > 1) {
    selectionReason = "majority_items_in_shop";
  }

  const savingsVsNextBest =
    sameCountCompetitors.length > 0
      ? Math.max(0, sameCountCompetitors[0].totalPrice - bestShop.totalPrice)
      : 0;

  const highestSameCountPrice =
    sameCountCompetitors.length > 0
      ? Math.max(...sameCountCompetitors.map((c) => c.totalPrice))
      : bestShop.totalPrice;
  const savingsVsHighestSameCount = Math.max(0, highestSameCountPrice - bestShop.totalPrice);

  // If primary (majority) shop is missing items, resolve them from best secondary store(s)
  const secondaryMap = new Map<string, SecondaryPickupPlan>();
  const remainingMissing = bestShop.missingItems;
  for (const missing of remainingMissing) {
    let bestCandidate: {
      supplier: SecondaryPickupPlan["supplier"];
      product: Product;
    } | null = null;
    for (const supp of suppliers) {
      if (supp.id === bestShop.supplier.id) continue;
      if (!supp.isOpen) continue;
      const suppProducts = products.filter((p) => p.supplierId === supp.id);
      const match = findMatchingProductInShop(missing, suppProducts);
      if (!match) continue;
      if (!bestCandidate) {
        bestCandidate = { supplier: supp, product: match };
      } else {
        const alreadyUsed = secondaryMap.has(supp.id);
        const bestAlreadyUsed = secondaryMap.has(bestCandidate.supplier.id);
        if (
          (alreadyUsed && !bestAlreadyUsed) ||
          (alreadyUsed === bestAlreadyUsed && match.price < bestCandidate.product.price)
        ) {
          bestCandidate = { supplier: supp, product: match };
        }
      }
    }
    if (bestCandidate) {
      const existing = secondaryMap.get(bestCandidate.supplier.id) || {
        supplier: bestCandidate.supplier,
        items: [],
        subtotal: 0,
      };
      existing.items.push({
        wantItem: missing,
        product: bestCandidate.product,
        price: bestCandidate.product.price,
      });
      existing.subtotal += bestCandidate.product.price;
      secondaryMap.set(bestCandidate.supplier.id, existing);
    }
  }

  const secondaryFulfillment = Array.from(secondaryMap.values());
  const combinedProducts: Product[] = [
    ...bestShop.matchedItems.map((m) => m.product),
    ...secondaryFulfillment.flatMap((s) => s.items.map((i) => i.product)),
  ];

  return {
    bestShop,
    evaluations: nonEmpty,
    selectionReason,
    savingsVsNextBest,
    savingsVsHighestSameCount,
    secondaryFulfillment,
    combinedProducts,
  };
}
