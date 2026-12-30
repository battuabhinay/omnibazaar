import type { AppLanguage } from "./i18n";
import type { Product } from "../types/marketplace";

const CATEGORY_TE: Record<string, string> = {
  "Fresh Fruits & Vegetables": "తాజా పండ్లు & కూరగాయలు",
  "Dairy, Eggs & Bakery": "పాలు, గుడ్లు & బేకరీ",
  "Meat & Seafood": "మాంసం & చేపలు",
  "Gourmet & Snacks": "స్నాక్స్ & చాక్లెట్లు",
  "Staples & Cooking Essentials": "కిరాణా & వంట సరుకులు",
  "Beverages": "పానీయాలు",
  "Home Care": "ఇంటి శుభ్రత వస్తువులు",
  "Beauty & Cosmetics": "అందం & సౌందర్యం",
  "Personal Care": "వ్యక్తిగత సంరక్షణ",
  "Baby Care": "పిల్లల సంరక్షణ",
  "Health & Wellness": "ఆరోగ్యం & వెల్‌నెస్",
  "Home & Kitchen": "ఇల్లు & వంటగది",
  "Electronics & Gadgets": "ఎలక్ట్రానిక్స్ & గాడ్జెట్లు",
  "Fashion & Footwear": "ఫ్యాషన్ & పాదరక్షలు",
  "Books & Stationery": "పుస్తకాలు & స్టేషనరీ",
  "Toys & Games": "బొమ్మలు & ఆటలు",
  "Pet Care": "పెంపుడు జంతువుల సంరక్షణ",
  "Frozen Foods": "ఫ్రోజెన్ ఆహారం",
  "Puja & Festive Needs": "పూజ & పండుగ సామాగ్రి",
  "Automotive & Utility": "వాహన & రోజువారీ వస్తువులు",
};

const SUBCATEGORY_TE: Record<string, string> = {
  "Fresh Fruits": "తాజా పండ్లు",
  "Vegetables": "కూరగాయలు",
  "Herbs": "ఆకుకూరలు",
  "Milk": "పాలు & పాల ఉత్పత్తులు",
  "Eggs": "గుడ్లు",
  "Bakery": "బేకరీ",
  "Chicken": "చికెన్",
  "Mutton": "మటన్",
  "Seafood": "చేపలు & రొయ్యలు",
  "Snacks": "స్నాక్స్",
  "Chocolates": "చాక్లెట్లు",
  "Gourmet Foods": "ప్రత్యేక ఆహారం",
  "Rice & Grains": "బియ్యం & ధాన్యాలు",
  "Pulses": "పప్పులు",
  "Spices & Oils": "మసాలాలు & నూనెలు",
  "Tea & Coffee": "టీ & కాఫీ",
  "Juices": "జ్యూస్‌లు",
  "Water": "నీరు",
  "Cleaning": "శుభ్రత",
  "Laundry": "లాండ్రీ",
  "Paper Products": "పేపర్ ఉత్పత్తులు",
  "Skin Care": "చర్మ సంరక్షణ",
  "Hair Care": "జుట్టు సంరక్షణ",
  "Cosmetics": "కాస్మెటిక్స్",
  "Bath & Body": "స్నానం & శరీర సంరక్షణ",
  "Oral Care": "దంత సంరక్షణ",
  "Grooming": "గ్రూమింగ్",
  "Diapers": "డైపర్లు",
  "Baby Food": "పిల్లల ఆహారం",
  "Baby Hygiene": "పిల్లల పరిశుభ్రత",
  "Vitamins": "విటమిన్లు",
  "Wellness": "వెల్‌నెస్",
  "First Aid": "ప్రథమ చికిత్స",
  "Cookware": "వంట పాత్రలు",
  "Kitchen Tools": "వంటగది పరికరాలు",
  "Storage": "స్టోరేజ్",
  "Accessories": "యాక్సెసరీలు",
  "Gadgets": "గాడ్జెట్లు",
  "Batteries": "బ్యాటరీలు",
  "Clothing": "బట్టలు",
  "Footwear": "పాదరక్షలు",
  "Notebooks": "నోట్‌బుక్‌లు",
  "Writing": "రచనా సామాగ్రి",
  "Books": "పుస్తకాలు",
  "Toys": "బొమ్మలు",
  "Board Games": "బోర్డ్ గేమ్స్",
  "Outdoor Play": "బయటి ఆటలు",
  "Pet Food": "పెంపుడు జంతువుల ఆహారం",
  "Treats": "ట్రీట్స్",
  "Pet Hygiene": "పెంపుడు జంతువుల శుభ్రత",
  "Frozen Snacks": "ఫ్రోజెన్ స్నాక్స్",
  "Ice Cream": "ఐస్ క్రీమ్",
  "Ready to Cook": "వండడానికి సిద్ధం",
  "Puja Essentials": "పూజ సామాగ్రి",
  "Festive Decor": "పండుగ అలంకరణ",
  "Incense": "అగరబత్తీలు",
  "Vehicle Care": "వాహన సంరక్షణ",
  "Tools": "పనిముట్లు",
  "Everyday Utility": "రోజువారీ వస్తువులు",
  "Daily Essentials": "రోజువారీ అవసరాలు",
};

export const PRODUCT_TE: Record<string, string> = {
  // Initial featured products
  "Seasonal Fruit Basket": "సీజనల్ పండ్ల బుట్ట",
  "Farm Fresh Tomatoes": "తాజా టమాటాలు",
  "Farm Fresh Milk": "తాజా పాలు",
  "Butter Croissants": "బట్టర్ క్రోసెంట్స్",
  "Everyday Spice Box": "మసాలా డబ్బా",
  "Crispy Banana Chips": "క్రిస్పీ అరటి చిప్స్",
  "Everyday Cookware Set": "వంట పాత్రల సెట్",
  "Multi-Surface Cleaner": "మల్టీ-సర్ఫేస్ క్లీనర్",
  "Daily Care Essentials": "రోజువారీ సంరక్షణ ప్యాక్",
  "Everyday Phone Accessory": "ఫోన్ యాక్సెసరీ",

  // Fruits, Vegetables & Herbs
  "Bananas": "అరటిపండ్లు",
  "Shimla Apples": "షిమ్లా యాపిల్స్",
  "Pomegranate": "దానిమ్మ పండ్లు",
  "Papaya": "బొప్పాయి",
  "Onions": "ఉల్లిపాయలు",
  "Potatoes": "బంగాళాదుంపలు",
  "Carrots": "క్యారెట్లు",
  "Green Capsicum": "పచ్చి క్యాప్సికమ్",
  "Lady Finger": "బెండకాయలు",
  "Coriander": "కొత్తిమీర",
  "Mint": "పుదీనా",
  "Curry Leaves": "కరివేపాకు",

  // Dairy, Eggs & Bakery
  "Full Cream Milk": "ఫుల్ క్రీమ్ పాలు",
  "Fresh Curd": "తాజా పెరుగు",
  "Paneer": "పనీర్",
  "Salted Butter": "వెన్న (బట్టర్)",
  "White Eggs": "తెల్ల గుడ్లు",
  "Brown Eggs": "బ్రౌన్ గుడ్లు",
  "Whole Wheat Bread": "గోధుమ బ్రెడ్",
  "Milk Bread": "మిల్క్ బ్రెడ్",
  "Pav Buns": "పావ్ బన్స్",

  // Meat & Seafood
  "Curry Cut Chicken": "కర్రీ కట్ చికెన్",
  "Boneless Breast": "బోన్‌లెస్ చికెన్ బ్రెస్ట్",
  "Mutton Curry Cut": "మటన్ కర్రీ కట్",
  "Mutton Keema": "మటన్ కీమా",
  "Rohu Slices": "రోహు చేప ముక్కలు",
  "Cleaned Prawns": "శుభ్రం చేసిన రొయ్యలు",

  // Gourmet & Snacks
  "Potato Wafers": "బంగాళాదుంప చిప్స్",
  "Masala Peanuts": "మసాలా వేరుశెనగలు",
  "Butter Murukku": "బట్టర్ మురుక్కు",
  "Milk Chocolate": "మిల్క్ చాక్లెట్",
  "Dark Chocolate": "డార్క్ చాక్లెట్",
  "Olive Oil": "ఆలివ్ నూనె",
  "Pasta Sauce": "పాస్తా సాస్",

  // Staples & Cooking Essentials
  "Sona Masoori Rice": "సోనా మసూరి బియ్యం",
  "Basmati Rice": "బాస్మతి బియ్యం",
  "Whole Wheat Atta": "గోధుమ పిండి",
  "Toor Dal": "కందిపప్పు",
  "Moong Dal": "పెసరపప్పు",
  "Chana Dal": "శనగపప్పు",
  "Turmeric Powder": "పసుపు పొడి",
  "Red Chilli Powder": "కారం పొడి",
  "Sunflower Oil": "సన్‌ఫ్లవర్ నూనె",
  "Iodised Salt": "అయోడైజ్డ్ ఉప్పు",

  // Beverages
  "Assam Tea": "అస్సాం టీ పొడి",
  "Filter Coffee": "ఫిల్టర్ కాఫీ",
  "Green Tea": "గ్రీన్ టీ",
  "Mango Drink": "మామిడి డ్రింక్",
  "Orange Juice": "నారింజ జ్యూస్",
  "Tender Coconut Water": "లేత కొబ్బరి నీరు",
  "Drinking Water": "తాగునీరు",
  "Soda Water": "సోడా వాటర్",

  // Home Care
  "Dishwash Liquid": "డిష్‌వాష్ లిక్విడ్",
  "Floor Cleaner": "ఫ్లోర్ క్లీనర్",
  "Scrub Pads": "స్క్రబ్ ప్యాడ్స్",
  "Detergent Powder": "డిటర్జెంట్ పౌడర్",
  "Fabric Conditioner": "ఫ్యాబ్రిక్ కండిషనర్",
  "Kitchen Towels": "కిచెన్ టవల్స్",
  "Tissue Box": "టిష్యూ బాక్స్",

  // Beauty & Cosmetics
  "Face Wash": "ఫేస్ వాష్",
  "Sunscreen SPF 50": "సన్‌స్క్రీన్ SPF 50",
  "Herbal Shampoo": "హెర్బల్ షాంపూ",
  "Coconut Hair Oil": "కొబ్బరి నూనె (జుట్టుకు)",
  "Matte Lipstick": "మ్యాట్ లిప్‌స్టిక్",
  "Kajal Pencil": "కాజల్ పెన్సిల్",

  // Personal Care
  "Bathing Soap": "స్నానం సబ్బు",
  "Body Lotion": "బాడీ లోషన్",
  "Toothpaste": "టూత్‌పేస్ట్",
  "Toothbrush": "టూత్‌బ్రష్",
  "Shaving Razor": "షేవింగ్ రేజర్",
  "Deodorant": "డియోడరెంట్",

  // Baby Care
  "Diaper Pants M": "డైపర్ ప్యాంట్స్ M",
  "Baby Wipes": "బేబీ వైప్స్",
  "Ragi Porridge Mix": "రాగి జావ మిక్స్",
  "Rice Cereal": "పిల్లల బియ్యం సిరియల్",
  "Baby Soap": "బేబీ సబ్బు",
  "Baby Oil": "బేబీ ఆయిల్",

  // Health & Wellness
  "Vitamin C Chewables": "విటమిన్ C ట్యాబ్లెట్లు",
  "Multivitamin": "మల్టీవిటమిన్",
  "Pure Honey": "స్వచ్ఛమైన తేనె",
  "Chyawanprash": "చ్యవనప్రాశ్",
  "Adhesive Bandages": "బ్యాండేజ్‌లు",
  "Antiseptic Liquid": "యాంటీసెప్టిక్ లిక్విడ్",

  // Home & Kitchen
  "Non-stick Pan": "నాన్-స్టిక్ పాన్",
  "Steel Kadai": "స్టీల్ కడాయి",
  "Kitchen Knife": "వంట కత్తి",
  "Vegetable Peeler": "కూరగాయల పీలర్",
  "Storage Jars": "స్టోరేజ్ జార్లు",
  "Lunch Box": "లంచ్ బాక్స్",

  // Electronics & Gadgets
  "USB-C Cable": "USB-C కేబుల్",
  "Fast Charger": "ఫాస్ట్ ఛార్జర్",
  "Wired Earphones": "వైర్డ్ ఇయర్‌ఫోన్స్",
  "LED Torch": "LED టార్చ్ లైట్",
  "AA Batteries": "AA బ్యాటరీలు",
  "AAA Batteries": "AAA బ్యాటరీలు",

  // Fashion & Footwear
  "Cotton T-shirt": "కాటన్ టీ-షర్ట్",
  "Ankle Socks": "యాంకిల్ సాక్స్",
  "Flip Flops": "చెప్పులు (ఫ్లిప్ ఫ్లాప్స్)",
  "Canvas Shoes": "కాన్వాస్ షూస్",
  "Cotton Cap": "కాటన్ క్యాప్",
  "Umbrella": "గొడుగు",

  // Books & Stationery
  "Ruled Notebook": "రూల్డ్ నోట్‌బుక్",
  "A4 Paper": "A4 పేపర్",
  "Ball Pens": "బాల్ పెన్నులు",
  "Pencil Set": "పెన్సిల్ సెట్",
  "Activity Book": "యాక్టివిటీ పుస్తకం",
  "Drawing Book": "డ్రాయింగ్ పుస్తకం",

  // Toys & Games
  "Soft Teddy": "సాఫ్ట్ టెడ్డీ బేర్",
  "Toy Car": "బొమ్మ కారు",
  "Ludo and Snakes": "లూడో & పాముల ఆట",
  "Chess Set": "చెస్ సెట్",
  "Cricket Bat": "క్రికెట్ బ్యాట్",
  "Flying Disc": "ఫ్లయింగ్ డిస్క్",

  // Pet Care
  "Dog Food": "కుక్కల ఆహారం",
  "Cat Food": "పిల్లుల ఆహారం",
  "Dog Biscuits": "కుక్కల బిస్కెట్లు",
  "Cat Treats": "పిల్లుల ట్రీట్స్",
  "Pet Shampoo": "పెట్ షాంపూ",

  // Frozen Foods
  "French Fries": "ఫ్రెంచ్ ఫ్రైస్",
  "Veg Nuggets": "వెజ్ నగ్గెట్స్",
  "Vanilla Tub": "వెనిల్లా ఐస్ క్రీమ్",
  "Kulfi": "కుల్ఫీ",
  "Frozen Parathas": "ఫ్రోజెన్ పరాఠాలు",
  "Veg Momos": "వెజ్ మోమోస్",

  // Puja & Festive Needs
  "Cotton Wicks": "పత్తి వత్తులు",
  "Camphor": "కర్పూరం",
  "Door Toran": "గుమ్మం తోరణం",
  "Clay Diyas": "మట్టి దీపాలు",
  "Sandal Agarbatti": "గంధం అగరబత్తీలు",
  "Dhoop Cones": "ధూప్ కోన్స్",

  // Automotive & Utility
  "Car Shampoo": "కార్ షాంపూ",
  "Microfibre Cloth": "మైక్రోఫైబర్ వస్త్రం",
  "Screwdriver Set": "స్క్రూడ్రైవర్ సెట్",
  "Measuring Tape": "కొలత టేప్",
  "Extension Board": "ఎక్స్‌టెన్షన్ బోర్డు",
  "Super Glue": "సూపర్ గ్లూ",
};

// Reverse synonym map so Telugu script & transliterated Telugu searches match real products
export const SEARCH_SYNONYMS: Array<[string[], string]> = [
  [["పాలు", "paalu", "palu"], "milk"],
  [["పెరుగు", "perugu"], "curd"],
  [["పనీర్", "paneer"], "paneer"],
  [["వెన్న", "బట్టర్", "venna"], "butter"],
  [["గుడ్లు", "గుడ్డు", "gudlu", "guddu"], "egg"],
  [["బ్రెడ్", "bred"], "bread"],
  [["టమాట", "టమాటాలు", "టమోటా", "tamata", "tomato"], "tomato"],
  [["ఉల్లి", "ఉల్లిపాయ", "ఉల్లిపాయలు", "ullipaya", "ulli"], "onion"],
  [["బంగాళాదుంప", "ఆలూ", "bangaladumpa", "aloo"], "potato"],
  [["క్యారెట్", "kyaret"], "carrot"],
  [["బెండకాయ", "బెండ", "bendakaya"], "lady finger"],
  [["క్యాప్సికమ్"], "capsicum"],
  [["కొత్తిమీర", "kothimeera"], "coriander"],
  [["పుదీనా", "pudina"], "mint"],
  [["కరివేపాకు", "karivepaku"], "curry leaves"],
  [["అరటి", "అరటిపండ్లు", "aratipandu", "arati"], "banana"],
  [["యాపిల్", "యాపిల్స్", "ఆపిల్"], "apple"],
  [["దానిమ్మ", "danimma"], "pomegranate"],
  [["బొప్పాయి", "boppai"], "papaya"],
  [["పండ్లు", "పండు", "pandlu"], "fruit"],
  [["కూరగాయలు", "కూరగాయ", "kooragayalu"], "vegetable"],
  [["బియ్యం", "biyyam", "rice"], "rice"],
  [["పిండి", "గోధుమ", "pindi", "godhuma"], "wheat"],
  [["కందిపప్పు", "kandipappu"], "toor dal"],
  [["పెసరపప్పు", "pesarapappu"], "moong dal"],
  [["శనగపప్పు", "senagapappu"], "chana dal"],
  [["పప్పు", "pappu"], "dal"],
  [["పసుపు", "pasupu"], "turmeric"],
  [["కారం", "karam"], "chilli"],
  [["ఉప్పు", "uppu"], "salt"],
  [["నూనె", "nune"], "oil"],
  [["మసాలా", "masala"], "spice"],
  [["చికెన్", "కోడి", "kodi"], "chicken"],
  [["మటన్", "మేక", "meka"], "mutton"],
  [["చేప", "చేపలు", "chepa", "chepalu"], "rohu"],
  [["రొయ్యలు", "రొయ్య", "royyalu"], "prawns"],
  [["టీ", "చాయ్"], "tea"],
  [["కాఫీ"], "coffee"],
  [["జ్యూస్"], "juice"],
  [["నీరు", "నీళ్ళు", "neeru", "neellu"], "water"],
  [["మామిడి", "mamidi"], "mango"],
  [["నారింజ", "narinja"], "orange"],
  [["కొబ్బరి", "kobbari"], "coconut"],
  [["సబ్బు", "sabbu"], "soap"],
  [["షాంపూ"], "shampoo"],
  [["పేస్ట్", "టూత్‌పేస్ట్"], "toothpaste"],
  [["బ్రష్", "టూత్‌బ్రష్"], "toothbrush"],
  [["తేనె", "thene"], "honey"],
  [["చాక్లెట్"], "chocolate"],
  [["చిప్స్"], "chips"],
  [["ఐస్ క్రీమ్", "కుల్ఫీ"], "kulfi"],
  [["బొమ్మ", "బొమ్మలు", "bomma"], "toy"],
  [["గొడుగు", "godugu"], "umbrella"],
  [["చెప్పులు", "cheppulu"], "flip flops"],
  [["దీపం", "దీపాలు", "deepam"], "diyas"],
  [["అగరబత్తీ", "అగరబత్తీలు"], "agarbatti"],
  [["కర్పూరం", "karpooram"], "camphor"],
  [["కత్తి", "katti"], "knife"],
  [["బ్యాటరీ", "బ్యాటరీలు"], "batteries"],
  [["ఛార్జర్"], "charger"],
  [["పెన్ను", "పెన్నులు"], "pens"],
  [["పుస్తకం", "పుస్తకాలు", "pusthakam"], "book"],
  [["నోట్‌బుక్"], "notebook"],
  [["డైపర్", "డైపర్లు"], "diaper"],
  [["మందు", "విటమిన్"], "vitamin"],
];

export function translateCategory(name: string, lang: AppLanguage): string {
  if (lang !== "te") return name;
  return CATEGORY_TE[name] || SUBCATEGORY_TE[name] || name;
}

export function translateSubcategory(sub: string, lang: AppLanguage): string {
  if (lang !== "te") return sub;
  return SUBCATEGORY_TE[sub] || CATEGORY_TE[sub] || sub;
}

export function translateProductName(name: string, lang: AppLanguage): string {
  if (lang !== "te") return name;
  return PRODUCT_TE[name] || name;
}

export function translateUnit(unit: string, lang: AppLanguage): string {
  if (lang !== "te") return unit;
  return unit
    .replace(/\bkg\b/gi, "కిలో")
    .replace(/\bml\b/gi, "మి.లీ")
    .replace(/\bg\b/gi, "గ్రా")
    .replace(/\bL\b/g, "లీ")
    .replace(/\bm\b/g, "మీ")
    .replace(/\bpcs\b/gi, "నగలు")
    .replace(/\bpc\b/gi, "నగ")
    .replace(/\bpieces\b/gi, "నగలు")
    .replace(/\brolls\b/gi, "రోల్స్")
    .replace(/\bbags\b/gi, "బ్యాగులు")
    .replace(/\btabs\b/gi, "ట్యాబ్లెట్లు")
    .replace(/\bsheets\b/gi, "షీట్లు")
    .replace(/\bpages\b/gi, "పేజీలు")
    .replace(/\bpairs\b/gi, "జతలు")
    .replace(/\bpulls\b/gi, "పుల్స్")
    .replace(/\bbasket\b/gi, "బుట్ట")
    .replace(/\bset\b/gi, "సెట్")
    .replace(/\bpack\b/gi, "ప్యాక్");
}

export function translateDescription(product: Product, lang: AppLanguage): string {
  if (lang !== "te") return product.description;
  const teName = translateProductName(product.name, "te");
  const teUnit = translateUnit(product.unit, "te");
  const teSub = product.subcategoryId ? translateSubcategory(product.subcategoryId, "te") : "";
  if (teSub) {
    return `${teName} (${teUnit}) — ${teSub} విభాగం నుండి తాజాగా, నాణ్యంగా ప్యాక్ చేయబడింది.`;
  }
  return `${teName} (${teUnit}) — మీ సమీప దుకాణం నుండి 5–10 నిమిషాల్లో తాజాగా డెలివరీ చేయబడుతుంది.`;
}

/**
 * Matches a search query written in English, Telugu script, or transliterated Telugu
 * against a product's English & Telugu name, category, subcategory, and description.
 */
export function matchesProductQuery(product: Product, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const teName = (PRODUCT_TE[product.name] || "").toLowerCase();
  const teSub = product.subcategoryId ? (SUBCATEGORY_TE[product.subcategoryId] || "").toLowerCase() : "";
  const haystack = `${product.name} ${product.brand} ${product.description} ${product.subcategoryId || ""} ${teName} ${teSub}`.toLowerCase();

  if (haystack.includes(q)) return true;

  for (const [triggers, englishTarget] of SEARCH_SYNONYMS) {
    if (triggers.some((tr) => q.includes(tr.toLowerCase()) || tr.toLowerCase().includes(q))) {
      if (haystack.includes(englishTarget)) return true;
    }
  }
  return false;
}
