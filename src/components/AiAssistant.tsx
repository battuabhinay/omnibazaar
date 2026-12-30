import React, { useEffect, useRef, useState } from "react";
import { Mic, ListChecks, Send, X, Volume2, VolumeX, Square } from "lucide-react";
import type { CartItem, Product } from "../types/marketplace";
import {
  AiLanguage, LOCALE, ParsedLine, REPLIES, SpeechRecognitionLike, detectIntent, detectLanguageFromText,
  getDisplayProductName, getDisplayUnit, getGreetingMessage, getOrderThankYouMessage, getSpeechRecognitionCtor,
  packsFor, parseShoppingList, speakText, stopSpeaking,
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
      {speaking ? <ellipse className="ob-talk" cx="32" cy="45" rx="5" ry="3.5" fill="#8B2F1F" />
        : <path d="M26 44q6 5 12 0" stroke="#8B2F1F" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

export const AiAssistant: React.FC<Props> = ({ products, cartItems, appLanguage, placedOrder, onAdd, onSetQuantity, onOpenCart }) => {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<AiLanguage>(appLanguage === "te" ? "te" : "en");
  const [mode, setMode] = useState<"speak" | "list">("speak");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [listText, setListText] = useState("");
  const [lines, setLines] = useState<ParsedLine[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micError, setMicError] = useState("");
  const confirming = useRef(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<(text: string, viaVoice: boolean) => void>(() => {});
  const t = REPLIES[lang];

  const stopListening = () => {
    recognition.current?.abort();
    recognition.current = null;
    setListening(false);
  };

  const say = (text: string, language: AiLanguage = lang, then?: () => void, extra?: ParsedLine[]) => {
    stopListening(); // never listen to its own voice
    setMessages((m) => [...m.slice(-30), { from: "ai", text, lines: extra }]);
    if (muted) return;
    speakText(text, language, () => setSpeaking(true), () => { setSpeaking(false); then?.(); });
  };

  const listen = (language: AiLanguage = lang) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return setMicError("Voice input isn't supported in this browser. Use Chrome or Edge, or type below.");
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
      if (e.error === "not-allowed") setMicError("Please allow microphone access, then tap the mic again.");
      setListening(false);
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    setMicError("");
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  };

  const basketSummary = (language: AiLanguage) => {
    const r = REPLIES[language];
    if (!cartItems.length) return r.empty;
    const items = cartItems.map((i) => `${i.quantity} × ${getDisplayProductName(i.product, language)} (${getDisplayUnit(i.product.unit, language)})`).join(". ");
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
    const again = viaVoice ? () => listen(language) : undefined; // keep the conversation going
    const name = (p: Product) => getDisplayProductName(p, language);

    if (intent === "yes") { say(r.opening, language); setOpen(false); return onOpenCart(); }
    if (intent === "no") return say(r.change, language, again);
    if (intent === "greet") return say(r.hello, language, again);
    if (intent === "thanks" || intent === "who" || intent === "delivery" || intent === "payment" || intent === "track" || intent === "help")
      return say(r[intent], language, again);
    if (intent === "repeat") { confirming.current = cartItems.length > 0; return say(basketSummary(language), language, again); }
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
    if (intent === "price")
      return say(ok.map((l) => `${name(l.product!)} (${getDisplayUnit(l.product!.unit, language)}) ${r.price} ₹${l.product!.price}.`).join(" "), language, again);
    if (intent === "remove") {
      ok.forEach((l) => onSetQuantity(l.product!.id, 0));
      return say(`${r.removed} ${ok.map((l) => name(l.product!)).join(", ")}.`, language, again);
    }
    if (intent === "change") {
      ok.forEach((l) => onSetQuantity(l.product!.id, l.packs));
      return say(`${r.updated} ${ok.map((l) => `${l.packs} × ${name(l.product!)}`).join(", ")}.`, language, again);
    }

    const parts: string[] = [];
    const added: ParsedLine[] = [];
    for (const l of ok.filter((x) => x.status !== "out_of_stock")) {
      if (!onAdd(l.product!, l.packs)) return setOpen(false); // sign-in window opens
      added.push(l);
    }
    const describe = (list: ParsedLine[]) => list.map((l) => `${l.packs} × ${name(l.product!)} (${getDisplayUnit(l.product!.unit, language)})`).join(", ");
    const full = added.filter((l) => l.status === "available");
    const low = added.filter((l) => l.status === "low_stock");
    const oos = ok.filter((l) => l.status === "out_of_stock");
    const missing = found.filter((l) => !l.product);
    if (full.length) parts.push(`${r.added} ${describe(full)}.`);
    if (low.length) parts.push(`${r.low} ${describe(low)}.`);
    if (oos.length) parts.push(`${r.oos} ${oos.map((l) => name(l.product!)).join(", ")}.`);
    if (missing.length) parts.push(`${r.missing} "${missing.map((l) => l.rawText).join(", ")}".`);
    say(parts.join(" "), language, again, added);
  };

  const swap = (messageIndex: number, line: ParsedLine, id: string) => {
    const next = line.options.find((p) => p.id === id);
    if (!next || !line.product || next.availableStock <= 0) return;
    const packs = Math.min(packsFor(line, next, line.packs), next.availableStock);
    onSetQuantity(line.product.id, 0);
    onAdd(next, packs);
    setMessages((m) => m.map((msg, i) => i !== messageIndex ? msg
      : { ...msg, lines: msg.lines?.map((l) => (l.id === line.id ? { ...l, product: next, packs } : l)) }));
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

  useEffect(() => { if (appLanguage === "te" || appLanguage === "en") setLang(appLanguage); }, [appLanguage]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, open]);
  useEffect(() => () => { stopSpeaking(); recognition.current?.abort(); }, []);
  // Thank the customer only after the server has confirmed the order.
  useEffect(() => {
    if (!placedOrder) return;
    setOpen(true);
    say(getOrderThankYouMessage(lang, placedOrder.number));
  }, [placedOrder]); // eslint-disable-line

  const analysed = lines.filter((l) => l.product && l.status !== "out_of_stock");
  const listTotal = analysed.reduce((s, l) => s + l.product!.price * l.packs, 0);
  const choose = (line: ParsedLine, id: string) => setLines((all) => all.map((l) => {
    if (l.id !== line.id) return l;
    const product = l.options.find((p) => p.id === id)!;
    const packs = packsFor(l, product, l.packs);
    return { ...l, product, packs: Math.min(packs, product.availableStock || packs),
      status: product.availableStock <= 0 ? "out_of_stock" : packs > product.availableStock ? "low_stock" : "available" };
  }));

  const picker = (line: ParsedLine, onPick: (id: string) => void) => (
    <select aria-label="Choose product" value={line.product!.id} onChange={(e) => onPick(e.target.value)}
      className="w-full text-xs border border-slate-200 rounded-lg p-1 bg-white">
      {line.options.map((p) => (
        <option key={p.id} value={p.id}>{getDisplayProductName(p, lang)} · {getDisplayUnit(p.unit, lang)} · ₹{p.price}</option>
      ))}
    </select>
  );

  if (!open)
    return (
      <button onClick={openAssistant} aria-label="Open Omni Bazaar AI"
        className="fixed right-4 bottom-24 sm:bottom-6 z-40 rounded-full shadow-xl cursor-pointer hover:scale-105 transition-transform">
        <Face size={62} speaking={false} listening={false} />
      </button>
    );

  return (
    <div role="dialog" aria-label="Omni Bazaar AI" className="fixed z-[45] inset-x-0 bottom-0 h-[82vh] sm:inset-auto sm:right-4 sm:bottom-4 sm:w-96 sm:h-[600px] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
      <div className="bg-[#14284B] text-white p-3 flex items-center gap-3">
        <Face size={46} speaking={speaking} listening={listening} />
        <div className="flex-1">
          <div className="font-bold text-sm">Omni Bazaar AI</div>
          <div className="text-xs text-slate-300" aria-live="polite">{listening ? "Listening…" : speaking ? "Speaking…" : "Shopping assistant"}</div>
        </div>
        <select aria-label="Language" value={lang} className="text-xs bg-white text-[#14284B] rounded-lg p-1"
          onChange={(e) => { const l = e.target.value as AiLanguage; setLang(l); say(getGreetingMessage(l), l); }}>
          <option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option>
        </select>
        <button aria-label={muted ? "Turn voice on" : "Turn voice off"} onClick={() => { stopSpeaking(); setSpeaking(false); setMuted(!muted); }} className="cursor-pointer">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button aria-label="Close" onClick={close} className="cursor-pointer"><X size={20} /></button>
      </div>

      <div className="grid grid-cols-2 gap-2 p-2 border-b border-slate-100">
        {([["speak", "AI Speak", Mic], ["list", "List & Quantity", ListChecks]] as const).map(([key, label, Icon]) => (
          <button key={key} onClick={() => { setMode(key); if (key === "list") { stopListening(); stopSpeaking(); setSpeaking(false); } }}
            className={`flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-semibold cursor-pointer ${mode === key ? "bg-[#D4560F] text-white" : "bg-slate-100 text-slate-700"}`}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {mode === "speak" ? (
        <>
          <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#F6F7F9]">
            {messages.map((m, i) => (
              <div key={i} className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm ${m.from === "me" ? "ml-auto bg-[#14284B] text-white" : "bg-white border border-slate-200"}`}>
                {m.text}
                {m.lines?.filter((l) => l.options.length > 1).map((l) => (
                  <div key={l.id} className="mt-2">{picker(l, (id) => swap(i, l, id))}</div>
                ))}
              </div>
            ))}
            <div ref={endRef} />
          </div>
          {micError && <p className="px-3 py-1 text-xs text-red-600">{micError}</p>}
          <form className="p-2 flex gap-2 border-t border-slate-200" onSubmit={(e) => { e.preventDefault(); handleRef.current(draft, false); setDraft(""); }}>
            <button type="button" aria-label={listening ? "Stop listening" : "Speak"} onClick={() => (listening ? stopListening() : listen())}
              className={`rounded-full p-3 text-white cursor-pointer ${listening ? "bg-green-600 animate-pulse" : "bg-[#D4560F]"}`}>
              {listening ? <Square size={18} /> : <Mic size={18} />}
            </button>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Speak or type…" className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 text-sm" />
            <button aria-label="Send" className="rounded-full p-3 bg-slate-100 cursor-pointer"><Send size={18} /></button>
          </form>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <textarea value={listText} onChange={(e) => setListText(e.target.value)} rows={5}
            placeholder={"2 kg rice\n1 litre oil\n3 soaps"} className="w-full border border-slate-200 rounded-xl p-3 text-sm" />
          <button onClick={() => setLines(parseShoppingList(listText, products))} className="w-full py-2 rounded-xl bg-[#14284B] text-white text-sm font-semibold cursor-pointer">Check my list</button>
          {lines.map((l) => (
            <div key={l.id} className="flex gap-3 border border-slate-200 rounded-xl p-2">
              {l.product?.imageUrls[0] && <img src={l.product.imageUrls[0]} alt="" className="w-14 h-14 rounded-lg object-cover" />}
              <div className="flex-1 min-w-0 text-xs space-y-1">
                {l.product ? (
                  <>
                    {picker(l, (id) => choose(l, id))}
                    <div>You asked: {l.wanted || l.packs} · Packs: {l.packs} × ₹{l.product.price} = <b>₹{l.status === "out_of_stock" ? 0 : l.packs * l.product.price}</b></div>
                    <div className={l.status === "available" ? "text-green-700" : "text-red-600 font-semibold"}>
                      {l.status === "out_of_stock" ? "OUT OF STOCK" : l.status === "low_stock" ? `Only ${l.product.availableStock} in stock` : `In stock (${l.product.availableStock})`}
                    </div>
                  </>
                ) : <div className="text-red-600">Not found: {l.rawText}</div>}
              </div>
            </div>
          ))}
          {analysed.length > 0 && (
            <button className="w-full py-3 rounded-xl bg-[#D4560F] text-white font-bold cursor-pointer"
              onClick={() => {
                if (!analysed.every((l) => onAdd(l.product!, l.packs))) return close();
                setLines([]); setListText(""); close(); onOpenCart();
              }}>
              Place order · ₹{listTotal} + ₹20 delivery
            </button>
          )}
        </div>
      )}
    </div>
  );
};
