import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  CreditCard,
  Smartphone,
  Building2,
  CheckCircle2,
  Lock,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

interface RazorpayModalProps {
  isOpen: boolean;
  amount: number;
  customerName: string;
  customerPhone: string;
  orderSummary: {
    itemsCount: number;
    subtotal: number;
    deliveryFee: number;
    shopName: string;
    feeLabel?: string;
    headline?: string;
  };
  onClose: () => void;
  onPaymentSuccess: (paymentDetails: {
    paymentId: string;
    orderId?: string;
    signature?: string;
    method: "upi" | "card" | "netbanking";
  }) => void;
}

export const RazorpayModal: React.FC<RazorpayModalProps> = ({
  isOpen,
  amount,
  customerName,
  customerPhone,
  orderSummary,
  onClose,
  onPaymentSuccess,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [upiApp, setUpiApp] = useState("gpay");
  const [upiId, setUpiId] = useState("aarav@okhdfcbank");
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 8821");
  const [cardExpiry, setCardExpiry] = useState("08/28");
  const [cardCvv, setCardCvv] = useState("421");
  const [selectedBank, setSelectedBank] = useState("HDFC");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [gatewayConfigured, setGatewayConfigured] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsSuccess(false);
      setIsProcessing(false);
      setPaymentError(null);
      return;
    }
    fetch("/api/payments/razorpay/config")
      .then((res) => res.json())
      .then((data) => setGatewayConfigured(Boolean(data?.configured)))
      .catch(() => setGatewayConfigured(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const loadRazorpayScript = (): Promise<boolean> => {
    if (window.Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const completeVerifiedPayment = async (
    orderId: string,
    paymentId: string,
    signature?: string
  ) => {
    const verifyRes = await fetch("/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature || "",
      }),
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.verified) {
      throw new Error(verifyData.error || "Payment signature verification failed.");
    }
    setIsProcessing(false);
    setIsSuccess(true);
    setTimeout(() => {
      onPaymentSuccess({
        paymentId,
        orderId,
        signature: signature || "",
        method: selectedMethod,
      });
    }, 800);
  };

  const handlePay = async () => {
    setPaymentError(null);
    setIsProcessing(true);
    try {
      const orderRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || "Unable to initiate Razorpay order.");
      }

      if (orderData.configured && orderData.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error("Could not load Razorpay Checkout script.");
        }
        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: orderData.currency || "INR",
          name: "Omnibazaar",
          image: `${window.location.origin}/logo-mark.png`,
          description: `Prepaid Order · ${orderSummary.shopName}`,
          order_id: orderData.orderId,
          prefill: {
            name: customerName,
            contact: customerPhone,
          },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await completeVerifiedPayment(
                response.razorpay_order_id,
                response.razorpay_payment_id,
                response.razorpay_signature
              );
            } catch (err: any) {
              setIsProcessing(false);
              setPaymentError(err?.message || "Payment verification failed.");
            }
          },
          modal: {
            ondismiss: () => {
              setIsProcessing(false);
            },
          },
        });
        rzp.open();
        return;
      }

      // Server sandbox mode when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set in environment
      const sandboxPaymentId = `pay_sb_${Date.now().toString(36).toUpperCase()}`;
      await completeVerifiedPayment(orderData.orderId, sandboxPaymentId);
    } catch (err: any) {
      setIsProcessing(false);
      setPaymentError(err?.message || "Payment processing failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-backdrop-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-modal-in">
        {/* Razorpay Brand Header */}
        <div className="bg-[#0b1e36] text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center font-bold text-sky-400">
              R
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm tracking-tight">Razorpay</span>
                <span className="text-[10px] bg-sky-500/20 text-sky-300 px-1.5 py-0.2 rounded font-mono font-medium">
                  {gatewayConfigured ? "Live Gateway" : "Sandbox Gateway"}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Fulfilling: {orderSummary.shopName}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-300 block uppercase tracking-wider">Amount Due</span>
            <span className="text-base font-extrabold font-mono text-emerald-400 tabular-nums">
              ₹{amount}
            </span>
          </div>
        </div>

        {/* Live Security Bar */}
        <div className="bg-emerald-50 px-4 py-2 border-b border-emerald-200/80 flex items-center justify-between text-[11px] text-emerald-950 font-medium">
          <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            256-Bit SSL Encrypted · 100% Prepaid Verification
          </span>
          <span className="bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded font-mono font-bold text-[10px] uppercase">
            {gatewayConfigured ? "LIVE PREPAID" : "SANDBOX PREPAID"}
          </span>
        </div>

        {/* Content */}
        {!isSuccess ? (
          <div className="p-5 space-y-4">
            {paymentError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}
            {/* Bill Summary Strip */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>{orderSummary.headline || `Items Subtotal (${orderSummary.itemsCount} items)`}</span>
                <span className="font-mono tabular-nums">₹{orderSummary.subtotal}</span>
              </div>
              {orderSummary.deliveryFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>{orderSummary.feeLabel || "Fixed Delivery Partner Charge"}</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    ₹{orderSummary.deliveryFee}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-900 font-bold pt-1 border-t border-slate-200">
                <span>Total Amount Charged</span>
                <span className="font-mono tabular-nums text-emerald-700">₹{amount}</span>
              </div>
            </div>

            {/* Payment Method Selector Tabs */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Prepaid Payment Option
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMethod("upi")}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    selectedMethod === "upi"
                      ? "border-sky-600 bg-sky-50 text-sky-900 shadow-xs"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-sky-600" />
                  <span>UPI / QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod("card")}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    selectedMethod === "card"
                      ? "border-sky-600 bg-sky-50 text-sky-900 shadow-xs"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-sky-600" />
                  <span>Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod("netbanking")}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    selectedMethod === "netbanking"
                      ? "border-sky-600 bg-sky-50 text-sky-900 shadow-xs"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Building2 className="w-4 h-4 text-sky-600" />
                  <span>Net Banking</span>
                </button>
              </div>
            </div>

            {/* Method Details */}
            {selectedMethod === "upi" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "gpay", label: "Google Pay" },
                    { id: "phonepe", label: "PhonePe" },
                    { id: "paytm", label: "Paytm" },
                  ].map((app) => (
                    <button
                      type="button"
                      key={app.id}
                      onClick={() => setUpiApp(app.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border text-center transition-colors cursor-pointer ${
                        upiApp === app.id
                          ? "border-sky-600 bg-sky-50 text-sky-900 font-bold"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {app.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Or Enter UPI ID / VPA
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 font-mono focus:outline-sky-600"
                    placeholder="mobile@upi"
                  />
                </div>
              </div>
            )}

            {selectedMethod === "card" && (
              <div className="space-y-3 pt-1 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Card Number
                  </label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Valid Thru
                    </label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      CVV
                    </label>
                    <input
                      type="password"
                      maxLength={3}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedMethod === "netbanking" && (
              <div className="space-y-2 pt-1 text-xs">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Popular Banks
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {["HDFC", "SBI", "ICICI", "Axis Bank"].map((bank) => (
                    <button
                      type="button"
                      key={bank}
                      onClick={() => setSelectedBank(bank)}
                      className={`p-2 rounded-lg border text-left font-medium transition-colors cursor-pointer ${
                        selectedBank === bank
                          ? "border-sky-600 bg-sky-50 text-sky-900 font-bold"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {bank}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pay Button */}
            <button
              onClick={handlePay}
              disabled={isProcessing}
              className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 active:scale-[0.98] shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Authorizing via Razorpay...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Pay ₹{amount} Securely</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>

            <button
              onClick={onClose}
              disabled={isProcessing}
              className="w-full py-1 text-xs font-medium text-slate-500 hover:text-slate-700 text-center cursor-pointer"
            >
              Cancel Payment
            </button>
          </div>
        ) : (
          /* Payment Success State */
          <div className="p-8 text-center space-y-3 animate-fade-up">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-emerald-400/35 animate-success-ring"
              />
              <div className="relative w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center shadow-sm animate-check-pop">
                <CheckCircle2 className="w-8 h-8" />
              </div>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Payment of ₹{amount} Successful!
            </h3>
            <p className="text-xs text-slate-600">
              Razorpay reference verified. Order dispatched to {orderSummary.shopName} for immediate fulfillment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
