import { PRODUCT_TE, SEARCH_SYNONYMS, translateProductName, translateUnit } from "./teluguCatalog";
import type { Product } from "../types/marketplace";

export type AiLanguage = "en" | "te" | "hi";
export const LOCALE: Record<AiLanguage, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };

export interface ParsedLine {
  id: string;
  rawText: string;
  options: Product[]; // matching products, best first; empty = not found
  product: Product | null;
  packs: number;
  wanted?: string; // weight/volume the customer asked for, e.g. "2 kg"
  status: "available" | "low_stock" | "out_of_stock" | "not_found";
}

export type Intent =
  | "yes" | "no" | "clear" | "repeat" | "price" | "remove" | "change" | "add"
  | "greet" | "thanks" | "who" | "delivery" | "payment" | "track" | "help";

const HINDI: Array<[string[], string]> = [
  [["दूध", "doodh"], "milk"], [["दही", "dahi"], "curd"], [["पनीर"], "paneer"], [["मक्खन", "बटर"], "butter"],
  [["अंडा", "अंडे", "anda", "ande"], "egg"], [["ब्रेड"], "bread"], [["चावल", "chawal"], "rice"],
  [["आटा", "atta"], "wheat"], [["तूर दाल"], "toor dal"], [["मूंग दाल"], "moong dal"], [["चना दाल"], "chana dal"],
  [["दाल"], "dal"], [["तेल"], "oil"], [["नमक", "namak"], "salt"], [["हल्दी", "haldi"], "turmeric"],
  [["मिर्च", "mirch"], "chilli"], [["प्याज", "pyaz"], "onion"], [["आलू", "aloo"], "potato"],
  [["टमाटर", "tamatar"], "tomato"], [["केला", "केले", "kela"], "banana"], [["सेब", "seb"], "apple"],
  [["साबुन", "sabun"], "soap"], [["शैम्पू"], "shampoo"], [["टूथपेस्ट"], "toothpaste"], [["चाय", "chai"], "tea"],
  [["कॉफी"], "coffee"], [["पानी", "paani"], "water"], [["चिकन"], "chicken"], [["मटन"], "mutton"],
  [["शहद", "shahad"], "honey"], [["चॉकलेट"], "chocolate"], [["चिप्स"], "chips"], [["चीनी", "शक्कर", "cheeni"], "sugar"],
  [["చక్కెర", "పంచదార", "chakkera"], "sugar"],
];

const NUMBERS: Array<[string[], string]> = [
  [["half", "అర", "आधा"], "0.5"], [["one", "a", "an", "ఒక", "ఒకటి", "एक"], "1"], [["two", "రెండు", "दो"], "2"],
  [["three", "మూడు", "तीन"], "3"], [["four", "నాలుగు", "चार"], "4"], [["five", "ఐదు", "पांच", "पाँच"], "5"],
  [["six", "ఆరు", "छह"], "6"], [["seven", "ఏడు", "सात"], "7"], [["eight", "ఎనిమిది", "आठ"], "8"],
  [["nine", "తొమ్మిది", "नौ"], "9"], [["ten", "పది", "दस"], "10"],
];

// Weight/volume words, converted to grams or millilitres.
const UNITS: Array<[string[], number, "g" | "ml"]> = [
  [["kg", "kgs", "kilo", "kilos", "kilogram", "kilograms", "కిలో", "కిలోలు", "కిలోల", "కేజీ", "కేజీలు", "किलो"], 1000, "g"],
  [["g", "gm", "gms", "gram", "grams", "గ్రాములు", "గ్రాముల", "ग्राम"], 1, "g"],
  [["l", "ltr", "litre", "litres", "liter", "liters", "లీటర్", "లీటర్లు", "లీటర్ల", "लीटर"], 1000, "ml"],
  [["ml", "मिली"], 1, "ml"],
];

const FILLER = new Set(
  ("i need want give me please add remove delete take out buy order get the of and some packet packets pack packs piece pieces pcs pc bottle bottles " +
   "price cost rate how much is what for from my list basket cart to change make instead quantity " +
   "నాకు కావాలి తీసేయండి తొలగించండి తీయండి చేర్చండి ఇవ్వండి ధర ఎంత రేటు మరియు ప్యాకెట్ ప్యాకెట్లు मुझे चाहिए हटाओ हटा दो निकालो निकाल दें कीमत दाम कितने का की और पैकेट करो").split(" ")
);

const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}.\s]/gu, " ").split(/\s+/).map((w) => w.replace(/^\.+|\.+$/g, "")).filter(Boolean);
const lookup = <T extends [string[], ...unknown[]]>(table: T[], w: string) => table.find(([keys]) => keys.includes(w));

function normalize(text: string): string[] {
  const spaced = text.replace(/(\d)(?=[^\d\s.,])/g, "$1 "); // "2kg" -> "2 kg"
  return words(spaced).map((w) => (lookup(NUMBERS, w)?.[1] as string) ?? w);
}

const stem = (w: string) => (/^[a-z]+$/.test(w) && w.length > 3 ? w.replace(/(oes)$/, "o").replace(/s$/, "") : w);

/** Whole-word matching, so "tea" never matches "steamer" and "oil" never matches "foil". */
function search(term: string[], products: Product[]): Product[] {
  if (!term.length) return [];
  const phrase = term.join(" ");
  const targets = new Set<string>();
  for (const [triggers, target] of [...SEARCH_SYNONYMS, ...HINDI]) {
    // Telugu plurals add a suffix (సబ్బు -> సబ్బులు), so non-Latin triggers also match as a word prefix.
    if (triggers.some((t) => ` ${phrase} `.includes(` ${t.toLowerCase()} `) ||
      (/[^\x00-\x7F]/.test(t) && t.length >= 3 && term.some((w) => w.startsWith(t) && w.length - t.length <= 3)))) targets.add(target);
  }
  // "toor dal" should not also pull in every other dal.
  const specific = [...targets].filter((t) => ![...targets].some((o) => o !== t && o.includes(t)));
  const queries = (specific.length ? specific : [phrase]).map((q) => words(q).map(stem));

  return products
    .filter((p) => p.isActive)
    .map((p) => {
      const name = words(`${p.name} ${PRODUCT_TE[p.name] || ""}`).map(stem);
      const other = words(`${p.brand} ${p.subcategoryId || ""}`).map(stem);
      let score = 0;
      for (const q of queries) {
        if (q.every((w) => name.includes(w))) score = Math.max(score, 100 - name.length);
        else if (q.every((w) => name.includes(w) || other.includes(w))) score = Math.max(score, 40);
      }
      // "milk" should mean Full Cream Milk before Milk Bread, and groceries before baby or beauty items.
      const english = words(p.name).map(stem);
      if (score && queries.some((q) => english.at(-1) === q.at(-1))) score += 30;
      if (score && ["cat-8", "cat-9", "cat-10", "cat-11"].includes(p.categoryId) && !term.some((w) => name.includes(w))) score -= 10;
      if (score && p.categoryId === "cat-10" && !/baby|బేబీ|बेबी/.test(phrase)) score -= 25;
      if (score && p.categoryId === "cat-5") score += 10;
      return { p, score };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => Number(b.p.availableStock > 0) - Number(a.p.availableStock > 0) || b.score - a.score || a.p.price - b.p.price)
    .map((m) => m.p);
}

function packSize(unit: string): { size: number; base: "g" | "ml" } | null {
  const t = normalize(unit);
  const u = t.length >= 2 ? lookup(UNITS, t[1]) : undefined;
  return u && Number(t[0]) > 0 ? { size: Number(t[0]) * (u[1] as number), base: u[2] as "g" | "ml" } : null;
}

/** Splits "2 kg rice 1 litre oil 3 soaps" (typed or spoken) into one token list per item. */
function splitItems(text: string): string[][] {
  const out: string[][] = [];
  for (const part of text.split(/[\n,;+]+|\s+(?:and|మరియు|और)\s+/i)) {
    const t = normalize(part);
    if (!t.length) continue;
    const quantityFirst = /^\d/.test(t.find((w) => !FILLER.has(w)) || "");
    let current: string[] = [];
    t.forEach((w, i) => {
      const startsNumber = /^\d/.test(w);
      const named = current.some((c) => !/^\d/.test(c) && !FILLER.has(c) && !lookup(UNITS, c));
      if (quantityFirst && startsNumber && named) { out.push(current); current = []; }
      current.push(w);
      // Quantity-after-item style: "rice 2 kg oil 1 litre"
      if (!quantityFirst && named && (lookup(UNITS, w) || (startsNumber && !lookup(UNITS, t[i + 1] || "")))) {
        out.push(current); current = [];
      }
    });
    if (current.length) out.push(current);
  }
  return out;
}

export function packsFor(line: Pick<ParsedLine, "wanted">, product: Product, count: number): number {
  const want = line.wanted ? packSize(line.wanted) : null;
  const have = packSize(product.unit);
  return want && have && want.base === have.base ? Math.max(1, Math.ceil(want.size / have.size)) : count;
}

export function parseShoppingList(input: string, products: Product[]): ParsedLine[] {
  const lines: ParsedLine[] = [];
  splitItems(input).forEach((tokens, idx) => {
    let count = 1;
    let wanted: string | undefined;
    const rest: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const w = tokens[i];
      if (/^\d+(\.\d+)?$/.test(w)) {
        const next = tokens[i + 1] || "";
        if (lookup(UNITS, next)) { wanted = `${w} ${next}`; i++; }
        else count = Math.min(99, Math.max(1, Math.round(Number(w))));
      } else if (!FILLER.has(w) && !lookup(UNITS, w)) rest.push(w);
    }
    if (!rest.length) return;
    const options = search(rest, products).slice(0, 5);
    const product = options[0] || null;
    const packs = product ? packsFor({ wanted }, product, count) : count;
    const status = !product ? "not_found" : product.availableStock <= 0 ? "out_of_stock" : packs > product.availableStock ? "low_stock" : "available";
    lines.push({ id: `l-${Date.now()}-${idx}`, rawText: tokens.join(" "), options, product, wanted,
      packs: product && product.availableStock > 0 ? Math.min(packs, product.availableStock) : packs, status });
  });
  return lines;
}

export function detectIntent(text: string, confirming: boolean): Intent {
  const t = ` ${words(text).join(" ")} `;
  const has = (...list: string[]) => list.some((w) => t.includes(` ${w} `));
  if (has("clear all", "remove all", "clear list", "empty cart", "empty basket", "అన్నీ తీసేయండి", "అన్నీ తొలగించండి", "सब हटाओ", "सब हटा दो", "खाली करो")) return "clear";
  if (has("remove", "delete", "take out", "తీసేయండి", "తొలగించండి", "తీయండి", "हटाओ", "हटा दो", "निकालो", "निकाल दो")) return "remove";
  if (confirming && has("yes", "yeah", "ok", "okay", "sure", "confirm", "place order", "అవును", "సరే", "हाँ", "हां", "ठीक है")) return "yes";
  if (confirming && has("no", "change", "wait", "వద్దు", "కాదు", "नहीं")) return "no";
  if (has("place order", "place my order", "checkout", "check out", "finish", "done", "that s all", "పూర్తయింది", "అంతే", "ఆర్డర్ చేయండి", "हो गया", "बस इतना", "ऑर्डर करो")) return "repeat";
  if (has("repeat", "read list", "read my list", "show list", "my list", "total", "bill", "లిస్ట్ చదవండి", "బిల్ ఎంత", "మొత్తం", "लिस्ट पढ़ो", "कुल बिल")) return "repeat";
  if (has("delivery", "డెలివరీ", "डिलीवरी")) return "delivery";
  if (has("price", "how much", "cost", "rate", "ధర", "రేటు", "कीमत", "दाम", "कितने का")) return "price";
  if (has("change", "make it", "instead", "మార్చండి", "बदलो")) return "change";
  if (has("pay", "payment", "upi", "google pay", "చెల్లింపు", "भुगतान")) return "payment";
  if (has("track", "where is my order", "order status", "ఆర్డర్ ఎక్కడ", "ऑर्डर कहाँ")) return "track";
  if (has("who are you", "your name", "are you human", "are you real", "నీ పేరు", "మీ పేరు", "आपका नाम")) return "who";
  if (has("thank you", "thanks", "ధన్యవాదాలు", "धन्यवाद")) return "thanks";
  if (has("help", "సహాయం", "मदद")) return "help";
  if (has("hi", "hello", "hey", "namaste", "నమస్కారం", "హలో", "नमस्ते")) return "greet";
  return "add";
}

export function detectLanguageFromText(text: string, fallback: AiLanguage): AiLanguage {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return fallback;
}

export const REPLIES = {
  en: {
    added: "Done. I added", removed: "Okay, I removed", updated: "Okay, I updated", missing: "I couldn't find", oos: "Sorry, this is out of stock:", low: "Only limited stock, so I added",
    unclear: "Sorry, I didn't get that. Please say the product name, like two kilos of rice.", empty: "Your basket is empty.", cleared: "Okay, your basket is now empty.",
    total: "Your total with delivery is", confirm: "Shall I open your basket to place the order?", opening: "Great. Opening your basket. Please check it and pay.", change: "Sure. Tell me what to change.",
    who: "I'm Omni, your AI shopping assistant. I'm a computer assistant, not a person.", thanks: "You're welcome! Anything else?", delivery: "Delivery charge is 20 rupees.",
    payment: "You can pay online at checkout by UPI, card or net banking.", track: "You can track it from the Orders tab.", help: "Say what you need, like two kilos of rice and one milk. You can also say remove, repeat, or place order.",
    hello: "Hello! What would you like to buy?", price: "costs",
  },
  te: {
    added: "సరే, చేర్చాను:", removed: "సరే, తొలగించాను:", updated: "సరే, మార్చాను:", missing: "ఇది దొరకలేదు:", oos: "క్షమించండి, ఇది స్టాక్‌లో లేదు:", low: "స్టాక్ తక్కువగా ఉంది, అందుకే ఇంతే చేర్చాను:",
    unclear: "క్షమించండి, అర్థం కాలేదు. రెండు కిలోల బియ్యం లాగా చెప్పండి.", empty: "మీ బాస్కెట్ ఖాళీగా ఉంది.", cleared: "సరే, మీ బాస్కెట్ ఖాళీ చేశాను.",
    total: "డెలివరీతో కలిపి మీ మొత్తం", confirm: "ఆర్డర్ కోసం బాస్కెట్ తెరవమంటారా?", opening: "సరే. మీ బాస్కెట్ తెరుస్తున్నాను. చూసి చెల్లించండి.", change: "సరే, ఏం మార్చాలో చెప్పండి.",
    who: "నేను Omni, మీ AI షాపింగ్ సహాయకుడిని. నేను కంప్యూటర్ సహాయకుడిని, మనిషిని కాదు.", thanks: "సంతోషం! ఇంకా ఏమైనా కావాలా?", delivery: "డెలివరీ ఛార్జీ 20 రూపాయలు.",
    payment: "చెక్అవుట్‌లో UPI, కార్డ్ లేదా నెట్ బ్యాంకింగ్‌తో చెల్లించవచ్చు.", track: "Orders ట్యాబ్‌లో మీ ఆర్డర్ చూడవచ్చు.", help: "మీకు కావలసింది చెప్పండి. తీసేయండి, లిస్ట్ చదవండి, పూర్తయింది అని కూడా చెప్పవచ్చు.",
    hello: "నమస్కారం! ఏం కావాలి?", price: "ధర",
  },
  hi: {
    added: "ठीक है, मैंने जोड़ा:", removed: "ठीक है, मैंने हटाया:", updated: "ठीक है, मैंने बदला:", missing: "यह नहीं मिला:", oos: "माफ़ कीजिए, यह स्टॉक में नहीं है:", low: "स्टॉक कम है, इसलिए इतना ही जोड़ा:",
    unclear: "माफ़ कीजिए, समझ नहीं आया। जैसे कहिए, दो किलो चावल।", empty: "आपकी बास्केट खाली है।", cleared: "ठीक है, आपकी बास्केट खाली कर दी।",
    total: "डिलीवरी के साथ आपका कुल", confirm: "क्या मैं ऑर्डर के लिए बास्केट खोलूँ?", opening: "ठीक है। आपकी बास्केट खोल रहा हूँ। देखकर भुगतान कीजिए।", change: "ज़रूर, बताइए क्या बदलना है।",
    who: "मैं Omni हूँ, आपका AI शॉपिंग सहायक। मैं कंप्यूटर सहायक हूँ, इंसान नहीं।", thanks: "आपका स्वागत है! और कुछ चाहिए?", delivery: "डिलीवरी शुल्क 20 रुपये है।",
    payment: "चेकआउट पर UPI, कार्ड या नेट बैंकिंग से भुगतान कर सकते हैं।", track: "Orders टैब में आप अपना ऑर्डर देख सकते हैं।", help: "जो चाहिए बताइए। आप हटाओ, लिस्ट पढ़ो या हो गया भी कह सकते हैं।",
    hello: "नमस्ते! आपको क्या चाहिए?", price: "की कीमत",
  },
} satisfies Record<AiLanguage, Record<string, string>>;

export function getGreetingMessage(lang: AiLanguage): string {
  if (lang === "te") {
    return "నమస్కారం! Omni Bazaar కి స్వాగతం. నేను మీ AI షాపింగ్ అసిస్టెంట్ Omni. ఈరోజు మీకు షాపింగ్‌లో ఎలా సహాయం చేయగలను?";
  }
  if (lang === "hi") {
    return "नमस्ते! Omni Bazaar में आपका स्वागत है। मैं आपका AI शॉपिंग असिस्टेंट Omni हूँ। आज मैं आपकी खरीदारी में कैसे मदद कर सकता हूँ?";
  }
  return "Hello! Welcome to Omni Bazaar! I'm your AI shopping assistant. My name is Omni. How can I help you with your shopping today?";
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

const MALE_VOICE_RE =
  /\b(male|david|mark|daniel|george|james|richard|ravi|prabhat|mohan|madhur|hemant|rishi|aaron|alex|fred|tom|oliver|william|thomas|arthur|benjamin|charles|edward|henry|john|joseph|michael|paul|peter|robert|samuel|stephen|guy|ryan|eric|brian|kevin|jason|andrew|matthew|christopher|diego|jorge|pablo|chirag|arjun|vikram|manish|suresh)\b/i;

const FEMALE_VOICE_RE =
  /\b(female|zira|hazel|susan|samantha|victoria|karen|moira|tessa|fiona|veena|lekha|heera|kalpana|swara|neerja|shruti|ananya|kavya|priya|aditi|nisha|divya|sonia|aria|jenny|ava|emma|olivia|libby|maisie|michelle|sarah|emily|linda|catherine|elizabeth|alice|laura|anna|kate|sara|maya|pooja|meera|sneha)\b/i;

function pickFemaleVoice(lang: AiLanguage): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const nonMale = voices.filter((v) => !MALE_VOICE_RE.test(v.name));
  const langMatches = nonMale.filter((v) => v.lang.toLowerCase().startsWith(lang));
  if (!langMatches.length) return null;

  const rank = (v: SpeechSynthesisVoice) =>
    (FEMALE_VOICE_RE.test(v.name) ? 10 : 0) +
    (v.lang.replace("_", "-").toLowerCase() === LOCALE[lang].toLowerCase() ? 4 : 0) +
    (/natural|neural/i.test(v.name) ? 3 : /google|enhanced|premium/i.test(v.name) ? 2 : 0);

  return langMatches.sort((a, b) => rank(b) - rank(a))[0] || null;
}

/** Speaks with a female-only voice preference (never picks a male-labeled voice). */
export function speakText(text: string, lang: AiLanguage, onStart?: () => void, onEnd?: () => void): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return onEnd?.();
  try {
    window.speechSynthesis.cancel();
    const voice = pickFemaleVoice(lang);
    const hasOnlyMale =
      window.speechSynthesis.getVoices().length > 0 &&
      !voice &&
      window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith(lang))
        .every((v) => MALE_VOICE_RE.test(v.name));
    if (hasOnlyMale) {
      onEnd?.();
      return;
    }
    const parts = text.match(/[^.!?।]+[.!?।]*/g)?.map((p) => p.trim()).filter(Boolean) || [text];
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = LOCALE[lang];
      u.rate = 0.98;
      u.pitch = 1.12;
      if (voice) u.voice = voice;
      if (i === 0) u.onstart = () => onStart?.();
      if (i === parts.length - 1) u.onend = u.onerror = () => onEnd?.();
      window.speechSynthesis.speak(u);
    });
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
