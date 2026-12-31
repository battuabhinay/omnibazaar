import React, { useEffect, useRef, useState } from "react";
import { Mic, Send, X, Volume2, VolumeX, Square, ShoppingBag } from "lucide-react";
import type { CartItem, Product } from "../types/marketplace";
import {
  AiLanguage,
  LOCALE,
  ParsedLine,
  REPLIES,
  SpeechRecognitionLike,
  detectIntent,
  detectLanguageFromText,
  getDisplayProductName,
  getDisplayUnit,
  getGreetingMessage,
  getOrderThankYouMessage,
  getSpeechRecognitionCtor,
  packsFor,
  parseShoppingList,
  speakText,
  stopSpeaking,
} from "../lib/aiShoppingEngine";

interface Props {
  products: Product[];
  cartItems: CartItem[];
  appLanguage: string;
  placedOrder: { number: string } | null;
  onAdd: (product: Product, quantity: number) => boolean;
  onSetQuantity: (productId: string, quantity: number) => void;
  onOpenCart: () => void;
}

type Message = { from: "ai" | "me"; text: string; lines?: ParsedLine[] };

const SHOW_BASKET_LABEL: Record<AiLanguage, string> = {
  en: "Show Basket",
  te: "బాస్కెట్ చూడండి",
  hi: "बास्केट देखें",
};

const TABLE_HEADERS: Record<
  AiLanguage,
  { item: string; price: string; status: string; inStock: string; oos: string; low: string }
> = {
  en: {
    item: "Product",
    price: "Price",
    status: "Status",
    inStock: "In Stock",
    oos: "Out of Stock",
    low: "Low Stock",
  },
  te: {
    item: "వస్తువు",
    price: "ధర",
    status: "స్థితి",
    inStock: "అందుబాటులో",
    oos: "స్టాక్ లేదు",
    low: "తక్కువ స్టాక్",
  },
  hi: {
    item: "उत्पाद",
    price: "कीमत",
    status: "स्थिति",
    inStock: "उपलब्ध",
    oos: "स्टॉक खत्म",
    low: "कम स्टॉक",
  },
};

function Face({ speaking, listening, size }: { speaking: boolean; listening: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <style>{`.ob-eye{animation:obBlink 4s infinite;transform-origin:center;transform-box:fill-box}
        .ob-talk{animation:obTalk .28s infinite alternate;transform-origin:center;transform-box:fill-box}
        @keyframes obBlink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
        @keyframes obTalk{from{transform:scaleY(.3)}to{transform:scaleY(1.2)}}
        @media (prefers-reduced-motion:reduce){.ob-eye,.ob-talk{animation:none}}`}</style>
      <circle cx="32" cy="32" r="30" fill="#14284B" stroke={listening ? "#22C55E" : "#FF8A3D"} strokeWidth="3" />
      <circle cx="32" cy="35" r="19" fill="#FFD9B8" />
      <path d="M13 31C13 17 22 11 32 11s19 6 19 20c-6-2-11-6-13-10-5 6-15 10-25 10z" fill="#2B1B12" />
      <ellipse className="ob-eye" cx="25" cy="35" rx="2.4" ry="3" fill="#111A2E" />
      <ellipse className="ob-eye" cx="39" cy="35" rx="2.4" ry="3" fill="#111A2E" />
      {speaking ? (
        <ellipse className="ob-talk" cx="32" cy="45" rx="5" ry="3.5" fill="#8B2F1F" />
      ) : (
        <path d="M26 44q6 5 12 0" stroke="#8B2F1F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

export const AiAssistant: React.FC<Props> = ({
  products,
  cartItems,
  appLanguage,
  placedOrder,
  onAdd,
  onSetQuantity,
  onOpenCart,
}) => {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<AiLanguage>(appLanguage === "te" ? "te" : "en");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micError, setMicError] = useState("");
  const confirming = useRef(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<(text: string, viaVoice: boolean) => void>(() => {});

  const basketCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const basketSubtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const stopListening = () => {
    recognition.current?.abort();
    recognition.current = null;
    setListening(false);
  };

  const say = (text: string, language: AiLanguage = lang, then?: () => void, extra?: ParsedLine[]) => {
    stopListening();
    setMessages((m) => [...m.slice(-30), { from: "ai", text, lines: extra }]);
    if (muted) return;
    speakText(
      text,
      language,
      () => setSpeaking(true),
      () => {
        setSpeaking(false);
        then?.();
      }
    );
  };

  const listen = (language: AiLanguage = lang) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError("Voice input isn't supported in this browser. Use Chrome or Edge, or type below.");
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    stopListening();
    const r = new Ctor();
    r.lang = LOCALE[language];
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => handleRef.current(e.results[0][0].transcript, true);
    r.onerror = (e) => {
      if (e.error === "not-allowed") {
        setMicError("Please allow microphone access, then tap the mic again.");
      }
      setListening(false);
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    setMicError("");
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  };

  const basketSummary = (language: AiLanguage) => {
    const r = REPLIES[language];
    if (!cartItems.length) return r.empty;
    const items = cartItems
      .map((i) => `${i.quantity} × ${getDisplayProductName(i.product, language)} (${getDisplayUnit(i.product.unit, language)})`)
      .join(". ");
    const total = cartItems.reduce((s, i) => s + i.product.price * i.quantity, 0) + 20;
    return `${items}. ${r.total} ₹${total}. ${r.confirm}`;
  };

  handleRef.current = (raw: string, viaVoice: boolean) => {
    const text = raw.trim();
    if (!text) return;
    const language = detectLanguageFromText(text, lang);
    if (language !== lang) setLang(language);
    const r = REPLIES[language];
    setMessages((m) => [...m, { from: "me", text }]);
    const intent = detectIntent(text, confirming.current);
    confirming.current = false;
    const again = viaVoice ? () => listen(language) : undefined;
    const name = (p: Product) => getDisplayProductName(p, language);

    if (intent === "yes") {
      say(r.opening, language);
      setOpen(false);
      return onOpenCart();
    }
    if (intent === "no") return say(r.change, language, again);
    if (intent === "greet") return say(r.hello, language, again);
    if (
      intent === "thanks" ||
      intent === "who" ||
      intent === "delivery" ||
      intent === "payment" ||
      intent === "track" ||
      intent === "help"
    ) {
      return say(r[intent], language, again);
    }
    if (intent === "repeat") {
      confirming.current = cartItems.length > 0;
      return say(basketSummary(language), language, again);
    }
    if (intent === "clear") {
      cartItems.forEach((i) => onSetQuantity(i.productId, 0));
      return say(r.cleared, language, again);
    }

    const pool = intent === "remove" || intent === "change" ? cartItems.map((i) => i.product) : products;
    const found = parseShoppingList(text, pool);
    const ok = found.filter((l) => l.product);
    if (!ok.length) {
      const missing = found.map((l) => l.rawText).join(", ");
      return say(missing && intent === "add" ? `${r.missing} "${missing}".` : r.unclear, language, again);
    }
    if (intent === "price") {
      return say(
        ok.map((l) => `${name(l.product!)} (${getDisplayUnit(l.product!.unit, language)}) ${r.price} ₹${l.product!.price}.`).join(" "),
        language,
        again,
        ok
      );
    }
    if (intent === "remove") {
      ok.forEach((l) => onSetQuantity(l.product!.id, 0));
      return say(`${r.removed} ${ok.map((l) => name(l.product!)).join(", ")}.`, language, again);
    }
    if (intent === "change") {
      ok.forEach((l) => onSetQuantity(l.product!.id, l.packs));
      return say(`${r.updated} ${ok.map((l) => `${l.packs} × ${name(l.product!)}`).join(", ")}.`, language, again, ok);
    }

    const parts: string[] = [];
    const added: ParsedLine[] = [];
    for (const l of ok.filter((x) => x.status !== "out_of_stock")) {
      if (!onAdd(l.product!, l.packs)) return setOpen(false);
      added.push(l);
    }
    const describe = (list: ParsedLine[]) =>
      list.map((l) => `${l.packs} × ${name(l.product!)} (${getDisplayUnit(l.product!.unit, language)})`).join(", ");
    const full = added.filter((l) => l.status === "available");
    const low = added.filter((l) => l.status === "low_stock");
    const oos = ok.filter((l) => l.status === "out_of_stock");
    const missing = found.filter((l) => !l.product);
    if (full.length) parts.push(`${r.added} ${describe(full)}.`);
    if (low.length) parts.push(`${r.low} ${describe(low)}.`);
    if (oos.length) parts.push(`${r.oos} ${oos.map((l) => name(l.product!)).join(", ")}.`);
    if (missing.length) parts.push(`${r.missing} "${missing.map((l) => l.rawText).join(", ")}".`);
    // Show both added and out-of-stock products in the product table with images and prices
    say(parts.join(" "), language, again, ok);
  };

  const swap = (messageIndex: number, line: ParsedLine, id: string) => {
    const next = line.options.find((p) => p.id === id);
    if (!next || !line.product || next.availableStock <= 0) return;
    const packs = Math.min(packsFor(line, next, line.packs), next.availableStock);
    onSetQuantity(line.product.id, 0);
    onAdd(next, packs);
    setMessages((m) =>
      m.map((msg, i) =>
        i !== messageIndex
          ? msg
          : { ...msg, lines: msg.lines?.map((l) => (l.id === line.id ? { ...l, product: next, packs } : l)) }
      )
    );
  };

  const openAssistant = () => {
    setOpen(true);
    say(getGreetingMessage(lang));
  };

  const close = () => {
    stopSpeaking();
    stopListening();
    setSpeaking(false);
    setOpen(false);
  };

  const handleShowBasket = () => {
    close();
    onOpenCart();
  };

  useEffect(() => {
    if (appLanguage === "te" || appLanguage === "en") setLang(appLanguage);
  }, [appLanguage]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open]);
  useEffect(() => () => {
    stopSpeaking();
    recognition.current?.abort();
  }, []);
  useEffect(() => {
    if (!placedOrder) return;
    setOpen(true);
    say(getOrderThankYouMessage(lang, placedOrder.number));
  }, [placedOrder]); // eslint-disable-line

  const headers = TABLE_HEADERS[lang];

  if (!open) {
    return (
      <button
        onClick={openAssistant}
        aria-label="Open Omni Bazaar AI"
        className="fixed right-4 bottom-24 sm:bottom-6 z-40 rounded-full shadow-xl cursor-pointer hover:scale-105 transition-transform"
      >
        <Face size={62} speaking={false} listening={false} />
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Omni Bazaar AI"
      className="fixed z-[45] inset-x-0 bottom-0 h-[84vh] sm:inset-auto sm:right-4 sm:bottom-4 sm:w-[410px] sm:h-[620px] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="bg-[#14284B] text-white p-3 flex items-center gap-3">
        <Face size={44} speaking={speaking} listening={listening} />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm">Omni Bazaar AI</div>
          <div className="text-xs text-slate-300" aria-live="polite">
            {listening ? "Listening…" : speaking ? "Speaking…" : "Voice shopping assistant"}
          </div>
        </div>
        <select
          aria-label="Language"
          value={lang}
          className="text-xs bg-white text-[#14284B] rounded-lg px-2 py-1 font-medium cursor-pointer"
          onChange={(e) => {
            const l = e.target.value as AiLanguage;
            setLang(l);
            say(getGreetingMessage(l), l);
          }}
        >
          <option value="en">English</option>
          <option value="te">తెలుగు</option>
          <option value="hi">हिन्दी</option>
        </select>
        <button
          aria-label={muted ? "Turn voice on" : "Turn voice off"}
          onClick={() => {
            stopSpeaking();
            setSpeaking(false);
            setMuted(!muted);
          }}
          className="cursor-pointer p-1 hover:bg-white/10 rounded-lg"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button aria-label="Close" onClick={close} className="cursor-pointer p-1 hover:bg-white/10 rounded-lg">
          <X size={20} />
        </button>
      </div>

      {/* Voice Conversation & Product Table */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#F6F7F9]">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-2xl px-3 py-2.5 text-sm ${
              m.from === "me"
                ? "ml-auto max-w-[85%] bg-[#14284B] text-white"
                : "w-full bg-white border border-slate-200 text-[#111A2E]"
            }`}
          >
            <p className="leading-relaxed">{m.text}</p>

            {/* Product Results Table with Images, Prices & Show Basket button */}
            {m.lines && m.lines.some((l) => l.product) && (
              <div className="mt-3 border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F9] border-b border-slate-200 text-[#475467] text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="px-2.5 py-2">{headers.item}</th>
                        <th className="px-2 py-2 text-right">{headers.price}</th>
                        <th className="px-2 py-2 text-right">{headers.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {m.lines
                        .filter((l) => l.product)
                        .map((l) => {
                          const p = l.product!;
                          const isOos = l.status === "out_of_stock" || p.availableStock <= 0;
                          const isLow = l.status === "low_stock";
                          return (
                            <tr key={l.id} className="align-middle">
                              <td className="px-2.5 py-2">
                                <div className="flex items-center gap-2 min-w-[140px]">
                                  {p.imageUrls[0] ? (
                                    <img
                                      src={p.imageUrls[0]}
                                      alt={getDisplayProductName(p, lang)}
                                      referrerPolicy="no-referrer"
                                      className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 shrink-0" />
                                  )}
                                  <div className="min-w-0 flex-1 space-y-1">
                                    {l.options.length > 1 ? (
                                      <select
                                        aria-label="Choose product"
                                        value={p.id}
                                        onChange={(e) => swap(i, l, e.target.value)}
                                        className="w-full text-[11px] font-semibold border border-slate-200 rounded px-1 py-0.5 bg-white"
                                      >
                                        {l.options.map((opt) => (
                                          <option key={opt.id} value={opt.id}>
                                            {getDisplayProductName(opt, lang)} · ₹{opt.price}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <p className="font-semibold text-[#111A2E] truncate text-[12px]">
                                        {getDisplayProductName(p, lang)}
                                      </p>
                                    )}
                                    <p className="text-[10px] text-[#667085] truncate">
                                      {l.packs} × {getDisplayUnit(p.unit, lang)}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2 py-2 text-right whitespace-nowrap font-mono font-bold text-[#111A2E]">
                                ₹{isOos ? p.price : p.price * l.packs}
                                {l.packs > 1 && !isOos && (
                                  <span className="block text-[9px] font-normal text-[#667085]">
                                    ₹{p.price} ea
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-2 text-right whitespace-nowrap">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    isOos
                                      ? "bg-rose-50 text-rose-700"
                                      : isLow
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {isOos ? headers.oos : isLow ? headers.low : headers.inStock}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Single Unified Basket Bar inside AI Assistant */}
      {basketCount > 0 && (
        <div className="px-3 py-2 bg-white border-t border-slate-200">
          <button
            type="button"
            onClick={handleShowBasket}
            className="w-full py-2.5 px-3 rounded-xl bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.99] text-white text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-all shadow-sm"
          >
            <span className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#FF8A3D] shrink-0" />
              <span className="truncate">
                {SHOW_BASKET_LABEL[lang]} ({basketCount})
              </span>
            </span>
            <span className="font-mono tabular-nums whitespace-nowrap text-[#FF8A3D]">
              ₹{basketSubtotal + 20} →
            </span>
          </button>
        </div>
      )}

      {micError && <p className="px-3 py-1.5 text-xs text-red-600 bg-red-50 border-t border-red-100">{micError}</p>}

      {/* Voice & Message Input */}
      <form
        className="p-2.5 flex gap-2 border-t border-slate-200 bg-white items-center"
        onSubmit={(e) => {
          e.preventDefault();
          handleRef.current(draft, false);
          setDraft("");
        }}
      >
        <button
          type="button"
          aria-label={listening ? "Stop listening" : "Speak"}
          onClick={() => (listening ? stopListening() : listen())}
          className={`rounded-full p-3 text-white cursor-pointer shrink-0 transition-colors ${
            listening ? "bg-green-600 animate-pulse" : "bg-[#D4560F] hover:bg-[#b8460a]"
          }`}
        >
          {listening ? <Square size={18} /> : <Mic size={18} />}
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            lang === "te"
              ? "మాట్లాడండి లేదా టైప్ చేయండి…"
              : lang === "hi"
              ? "बोलें या टाइप करें…"
              : "Speak or type product name…"
          }
          className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#14284B]"
        />
        <button
          aria-label="Send"
          className="rounded-full p-3 bg-slate-100 hover:bg-slate-200 text-[#14284B] cursor-pointer shrink-0"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};
