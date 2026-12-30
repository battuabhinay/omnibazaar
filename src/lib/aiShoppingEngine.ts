import { matchesProductQuery, translateProductName, translateUnit } from "./teluguCatalog";
import type { Product } from "../types/marketplace";

export type AiLanguage = "en" | "te" | "hi";

export interface ParsedLineItem {
  id: string;
  rawText: string;
  product: Product | null;
  requestedQty: number;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  status: "available" | "low_stock" | "out_of_stock" | "not_found";
}

export type VoiceIntent =
  | "confirm_yes"
  | "confirm_no"
  | "clear_all"
  | "repeat_list"
  | "ask_price"
  | "remove_items"
  | "add_items";

// Multilingual number word map
const NUMBER_WORDS: Array<[RegExp, number]> = [
  [/\b(half|0\.5)\b|అర|आधा/gi, 1],
  [/\b(one|single|1)\b|ఒక|ఒకటి|एक/gi, 1],
  [/\b(two|2)\b|రెండు|दो/gi, 2],
  [/\b(three|3)\b|మూడు|तीन/gi, 3],
  [/\b(four|4)\b|నాలుగు|चार/gi, 4],
  [/\b(five|5)\b|ఐదు|पांच|पाँच/gi, 5],
  [/\b(six|6)\b|ఆరు|छह/gi, 6],
  [/\b(seven|7)\b|ఏడు|सात/gi, 7],
  [/\b(eight|8)\b|ఎనిమిది|आठ/gi, 8],
  [/\b(nine|9)\b|తొమ్మిది|नौ/gi, 9],
  [/\b(ten|10)\b|పది|दस/gi, 10],
];

// Extra Hindi search synonyms mapped to English catalog terms
const HINDI_SYNONYMS: Array<[string[], string]> = [
  [["दूध", "doodh"], "milk"],
  [["दही", "dahi"], "curd"],
  [["पनीर"], "paneer"],
  [["मक्खन", "बटर"], "butter"],
  [["अंडा", "अंडे", "anda", "ande"], "egg"],
  [["ब्रेड", "रोटी"], "bread"],
  [["चावल", "chawal"], "rice"],
  [["आटा", "atta"], "wheat"],
  [["दाल", "तूर", "मूंग", "चना"], "dal"],
  [["तेल", "tel"], "oil"],
  [["नमक", "namak"], "salt"],
  [["हल्दी", "haldi"], "turmeric"],
  [["मिर्च", "mirch"], "chilli"],
  [["प्याज", "pyaz"], "onion"],
  [["आलू", "aloo"], "potato"],
  [["टमाटर", "tamatar"], "tomato"],
  [["केला", "केले", "kela"], "banana"],
  [["सेब", "seb"], "apple"],
  [["साबुन", "sabun"], "soap"],
  [["शैम्पू"], "shampoo"],
  [["टूथपेस्ट", "पेस्ट"], "toothpaste"],
  [["चाय", "chai"], "tea"],
  [["कॉफी"], "coffee"],
  [["पानी", "paani"], "water"],
  [["चिकन"], "chicken"],
  [["मटन"], "mutton"],
  [["मछली"], "rohu"],
  [["शहद", "shahad"], "honey"],
  [["चॉकलेट"], "chocolate"],
  [["चिप्स"], "chips"],
  [["चीनी", "शक्कर", "cheeni", "sugar"], "honey"],
];

export function detectLanguageFromText(text: string, fallback: AiLanguage): AiLanguage {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (text.trim().length >= 3) return "en";
  return fallback;
}

export function getGreetingMessage(lang: AiLanguage): string {
  if (lang === "te") {
    return "నమస్కారం! Omni Bazaar కి స్వాగతం. నేను మీ AI షాపింగ్ అసిస్టెంట్ Omni Bazaar. ఈరోజు మీకు షాపింగ్‌లో ఎలా సహాయం చేయగలను?";
  }
  if (lang === "hi") {
    return "नमस्ते! Omni Bazaar में आपका स्वागत है। मैं आपका AI शॉपिंग असिस्टेंट Omni Bazaar हूँ। आज मैं आपकी खरीदारी में कैसे मदद कर सकता हूँ?";
  }
  return "Hello! Welcome to Omni Bazaar! I'm your AI shopping assistant. My name is Omni Bazaar. How can I help you with your shopping today?";
}

export function getOrderThankYouMessage(lang: AiLanguage, orderId: string): string {
  if (lang === "te") {
    return `Omni Bazaar లో మీ ఆర్డర్ చేసినందుకు ధన్యవాదాలు! మాపై నమ్మకం ఉంచినందుకు సంతోషిస్తున్నాము. మీ ఆర్డర్ విజయవంతంగా నమోదైంది. మీ ఆర్డర్ ఐడి ${orderId}. మరోసారి ధన్యవాదాలు!`;
  }
  if (lang === "hi") {
    return `Omni Bazaar पर अपना ऑर्डर देने के लिए धन्यवाद! हमें आपसे खरीदारी करके खुशी हुई। आपका ऑर्डर सफलतापूर्वक दर्ज हो गया है। आपका ऑर्डर आईडी ${orderId} है। धन्यवाद!`;
  }
  return `Thank you for placing your order with Omni Bazaar! We truly appreciate your shopping. Your order has been successfully placed. Your order ID is ${orderId}. Happy Shopping!`;
}

export function getDisplayProductName(product: Product, lang: AiLanguage): string {
  return lang === "te" ? translateProductName(product.name, "te") : product.name;
}

export function getDisplayUnit(unit: string, lang: AiLanguage): string {
  return lang === "te" ? translateUnit(unit, "te") : unit;
}

export function detectIntent(text: string): VoiceIntent {
  const lower = text.trim().toLowerCase();
  if (
    /\b(yes|yeah|sure|confirm|place order|proceed|buy now|okay place)\b/.test(lower) ||
    /(అవును|ప్లేస్|నిర్ధారించు|కొనండి|సరే ఆర్డర్)/.test(lower) ||
    /(हाँ|हां|ऑर्डर करो|पक्का|खरीद लो)/.test(lower)
  ) {
    return "confirm_yes";
  }
  if (
    /\b(no|cancel order|change|modify|wait)\b/.test(lower) ||
    /(వద్దు|మార్చాలి|మార్చు|ఆగు)/.test(lower) ||
    /(नहीं|बदलो|रुको)/.test(lower)
  ) {
    return "confirm_no";
  }
  if (
    /\b(remove all|clear all|clear list|empty cart|empty basket)\b/.test(lower) ||
    /(అన్నీ తీసేయండి|అన్నీ తొలగించండి|ఖాళీ చేయండి)/.test(lower) ||
    /(सब हटाओ|सब हटा दो|खाली करो)/.test(lower)
  ) {
    return "clear_all";
  }
  if (
    /\b(repeat|read list|what is in my|show list|finish|done shopping|summary)\b/.test(lower) ||
    /(మళ్ళీ చదవండి|లిస్ట్ చదవండి|పూర్తయింది|బిల్ ఎంత|మొత్తం)/.test(lower) ||
    /(फिर से पढ़ो|लिस्ट पढ़ो|हो गया|कुल बिल)/.test(lower)
  ) {
    return "repeat_list";
  }
  if (
    /\b(price|how much|cost|rate)\b/.test(lower) ||
    /(ధర ఎంత|రేటు|ఎంత|ధర)/.test(lower) ||
    /(कीमत|दाम|कितने का)/.test(lower)
  ) {
    return "ask_price";
  }
  if (
    /\b(remove|delete|drop|take out)\b/.test(lower) ||
    /(తీసేయండి|తొలగించండి|తీయండి|వద్దు)/.test(lower) ||
    /(हटाओ|हटा दो|निकालो|निकाल दो)/.test(lower)
  ) {
    return "remove_items";
  }
  return "add_items";
}

function extractQuantity(segment: string): number {
  const numMatch = segment.match(/\b(\d+)\b/);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    if (n > 0 && n <= 99) return n;
  }
  for (const [regex, val] of NUMBER_WORDS) {
    if (regex.test(segment)) {
      regex.lastIndex = 0;
      return val;
    }
  }
  return 1;
}

function findMatchingProduct(segment: string, products: Product[]): Product | null {
  const cleaned = segment
    .replace(/\b(\d+|kg|g|gm|gms|litre|liter|l|ml|pcs|pc|pack|packs|packets?|bottle|bottles?|soap|soaps|want|need|give|me|add|remove|delete|please|buy|order|price|of|the|a|an|half|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, " ")
    .replace(/(నాకు|కావాలి|తీసేయండి|తొలగించండి|చేర్చండి|కిలోల|కిలోలు|కిలో|లీటర్|లీటర్ల|గ్రాముల|ధర|ఎంత|మరియు|యొక్క)/g, " ")
    .replace(/(मुझे|चाहिए|हटाओ|हटा दो|निकाल दो|किलो|लीटर|ग्राम|कीमत|कितने|का|और)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const searchTerm = cleaned.length >= 2 ? cleaned : segment.trim();

  // Direct Telugu / English matcher
  const directMatches = products.filter((p) => p.isActive && matchesProductQuery(p, searchTerm));
  if (directMatches.length > 0) {
    // Prefer in-stock match if multiple stores carry the same item
    const inStock = directMatches.find((p) => p.availableStock > 0);
    return inStock || directMatches[0];
  }

  // Try Hindi synonym mapping
  const lower = segment.toLowerCase();
  for (const [triggers, target] of HINDI_SYNONYMS) {
    if (triggers.some((tr) => lower.includes(tr.toLowerCase()))) {
      const hiMatches = products.filter((p) => p.isActive && matchesProductQuery(p, target));
      if (hiMatches.length > 0) {
        return hiMatches.find((p) => p.availableStock > 0) || hiMatches[0];
      }
    }
  }

  // Word-by-word fallback (handles minor spelling or extra words)
  const words = searchTerm
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);
  for (const word of words) {
    const wordMatches = products.filter((p) => p.isActive && matchesProductQuery(p, word));
    if (wordMatches.length > 0) {
      return wordMatches.find((p) => p.availableStock > 0) || wordMatches[0];
    }
  }

  // Fallback plural singularization (e.g., "soaps" -> "soap")
  if (searchTerm.endsWith("s") && searchTerm.length > 3) {
    const singular = searchTerm.slice(0, -1);
    const singMatches = products.filter((p) => p.isActive && matchesProductQuery(p, singular));
    if (singMatches.length > 0) {
      return singMatches.find((p) => p.availableStock > 0) || singMatches[0];
    }
  }

  return null;
}

export function parseShoppingList(
  rawInput: string,
  products: Product[]
): ParsedLineItem[] {
  const segments = rawInput
    .split(/[\n,;]+|\s+\b(?:and|మరియు|और)\b\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  return segments.map((seg, idx) => {
    const requestedQty = extractQuantity(seg);
    const product = findMatchingProduct(seg, products);

    if (!product) {
      return {
        id: `ai-item-${Date.now()}-${idx}`,
        rawText: seg,
        product: null,
        requestedQty,
        unitPrice: 0,
        lineTotal: 0,
        availableStock: 0,
        status: "not_found",
      };
    }

    if (product.availableStock <= 0) {
      return {
        id: `ai-item-${Date.now()}-${idx}`,
        rawText: seg,
        product,
        requestedQty,
        unitPrice: product.price,
        lineTotal: 0,
        availableStock: 0,
        status: "out_of_stock",
      };
    }

    const cappedQty = Math.min(requestedQty, product.availableStock);
    return {
      id: `ai-item-${Date.now()}-${idx}`,
      rawText: seg,
      product,
      requestedQty: cappedQty,
      unitPrice: product.price,
      lineTotal: product.price * cappedQty,
      availableStock: product.availableStock,
      status: requestedQty > product.availableStock ? "low_stock" : "available",
    };
  });
}

export function buildSummarySpeech(
  lang: AiLanguage,
  items: Array<{ product: Product; quantity: number }>,
  total: number
): string {
  if (items.length === 0) {
    if (lang === "te") return "మీ షాపింగ్ లిస్ట్ ప్రస్తుతం ఖాళీగా ఉంది.";
    if (lang === "hi") return "आपकी शॉपिंग लिस्ट अभी खाली है।";
    return "Your shopping list is currently empty.";
  }

  const lines = items.map((item, idx) => {
    const name = getDisplayProductName(item.product, lang);
    return `${idx + 1}. ${name} – ${item.quantity}`;
  });

  if (lang === "te") {
    return `మీ షాపింగ్ లిస్ట్ పూర్తయింది. ${lines.join(". ")}. మీ మొత్తం బిల్లు ₹${total}. మీరు ఈ ఆర్డర్‌ను ప్లేస్ చేయాలనుకుంటున్నారా?`;
  }
  if (lang === "hi") {
    return `आपकी शॉपिंग लिस्ट तैयार है। ${lines.join(". ")}. आपका कुल बिल ₹${total} है। क्या आप यह ऑर्डर प्लेस करना चाहते हैं?`;
  }
  return `Your shopping list is ready. ${lines.join(". ")}. Your total bill is ₹${total}. Would you like to place this order?`;
}

// --- Browser Object Model (BOM) Text-to-Speech ---
export function stopSpeaking(): void {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function speakText(
  text: string,
  lang: AiLanguage,
  onEnd?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const locale = lang === "te" ? "te-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    utterance.lang = locale;
    utterance.rate = 0.96;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const matchVoice =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (matchVoice) {
      utterance.voice = matchVoice;
    }

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionLike)
    | null;
}
