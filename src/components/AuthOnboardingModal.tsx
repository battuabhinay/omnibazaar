import React, { useState, useEffect } from "react";
import {
  X,
  UserCheck,
  Store,
  Truck,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  ArrowRight,
  LogIn,
  Mail,
  KeyRound,
} from "lucide-react";
import { RazorpayModal } from "./RazorpayModal";
import type { User, SupplierProfile, DeliveryPartner, UserRole } from "../types/marketplace";

interface AuthOnboardingModalProps {
  isOpen: boolean;
  initialMode?: "login" | "supplier" | "rider";
  onClose: () => void;
  onAuthenticated: (
    user: User,
    role: UserRole,
    profiles?: { supplierProfile?: SupplierProfile | null; riderProfile?: DeliveryPartner | null }
  ) => void;
  onSupplierRegistered: (supplier: SupplierProfile) => void;
  onRiderRegistered: (rider: DeliveryPartner) => void;
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  isOpen,
  initialMode = "login",
  onClose,
  onAuthenticated,
  onSupplierRegistered,
  onRiderRegistered,
}) => {
  const [tab, setTab] = useState<"login" | "supplier" | "rider">(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialMode);
      setError(null);
      setSuccessMessage(null);
    }
  }, [isOpen, initialMode]);

  // Email (Supabase Auth) & Mobile OTP state
  const [custName, setCustName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailMode, setEmailMode] = useState<"signin" | "signup">("signin");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  // Supplier Onboarding state
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [suppPhone, setSuppPhone] = useState("");
  const [suppEmail, setSuppEmail] = useState("");
  const [suppAddress, setSuppAddress] = useState("");
  const [suppCity, setSuppCity] = useState("Hyderabad");
  const [suppPin, setSuppPin] = useState("500081");
  const [fssai, setFssai] = useState("");
  const [gstin, setGstin] = useState("");
  const [tradeLicense, setTradeLicense] = useState("");

  // Rider Onboarding state
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [vehicleType, setVehicleType] = useState<DeliveryPartner["vehicleType"]>("ev_scooter");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [drivingLicense, setDrivingLicense] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [supplierPayOpen, setSupplierPayOpen] = useState(false);

  if (!isOpen) return null;

  const handleSupabaseEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const endpoint = emailMode === "signup" ? "/api/auth/email/signup" : "/api/auth/email/login";
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(emailMode === "signup" ? { fullName: custName.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.confirmationRequired) {
        setSuccessMessage(
          data.message ||
            "Account created! Check your email and click the confirmation link from Supabase before signing in."
        );
        setPassword("");
        setEmailMode("signin");
        return;
      }
      if (res.ok && data.success && data.user) {
        const targetRole: UserRole = data.supplierProfile
          ? "supplier"
          : data.riderProfile
          ? "delivery"
          : "customer";
        onAuthenticated(data.user, targetRole, {
          supplierProfile: data.supplierProfile,
          riderProfile: data.riderProfile,
        });
        onClose();
      } else {
        setError(data.error || "Unable to complete sign-in.");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), fullName: custName.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setOtpSent(true);
        setOtp("");
      } else {
        setError(data.error || "Failed to send OTP.");
      }
    } catch {
      setError("Network error while sending OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim(),
          otp: otp.trim(),
          fullName: custName.trim() || "Omnibazaar Customer",
          role: "customer",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        const targetRole: UserRole = data.supplierProfile
          ? "supplier"
          : data.riderProfile
          ? "delivery"
          : data.user.role || "customer";
        onAuthenticated(data.user, targetRole, {
          supplierProfile: data.supplierProfile,
          riderProfile: data.riderProfile,
        });
        onClose();
      } else {
        setError(data.error || "Invalid OTP.");
      }
    } catch {
      setError("Failed to verify OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!shopName.trim() || !ownerName.trim() || !suppPhone.trim() || !suppAddress.trim()) {
      setError("Please fill all required store details first.");
      return;
    }
    setSupplierPayOpen(true);
  };

  const completeSupplierOnboardingAfterPayment = async (paymentDetails: {
    paymentId: string;
    orderId?: string;
    signature?: string;
    method: "upi" | "card" | "netbanking";
  }) => {
    setSupplierPayOpen(false);
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/suppliers/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName,
          ownerName,
          phone: suppPhone,
          email: suppEmail || undefined,
          address: suppAddress,
          city: suppCity,
          pinCode: suppPin,
          fssaiNumber: fssai,
          gstinNumber: gstin,
          tradeLicenseNumber: tradeLicense,
          onboardingPaid: true,
          onboardingPaymentId: paymentDetails.paymentId,
          razorpayOrderId: paymentDetails.orderId,
          razorpaySignature: paymentDetails.signature,
          onboardingFeePaid: 499,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.supplier) {
        onSupplierRegistered(data.supplier);
        onClose();
      } else {
        setError(data.error || "Store registration failed.");
      }
    } catch {
      setError("Network error during supplier registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRider = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/riders/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: riderName,
          phone: riderPhone,
          vehicleType,
          vehicleNumber,
          drivingLicense,
          aadhaarNumber: aadhaar,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.rider) {
        onRiderRegistered(data.rider);
        onClose();
      } else {
        setError(data.error || "Rider registration failed.");
      }
    } catch {
      setError("Network error during rider registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-emerald-950 text-white">
          <div className="flex items-center gap-2">
            <LogIn className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold">Omnibazaar Account & Partner Onboarding</h2>
              <p className="text-[11px] text-emerald-300">
                Sign in with Mobile OTP or Supabase email, or onboard your local shop & fleet
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/60 hover:text-white p-1 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 p-1.5 gap-1 text-xs font-semibold">
          <button
            onClick={() => { setTab("login"); setError(null); }}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === "login" ? "bg-white text-emerald-800 shadow-xs border border-slate-200" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            onClick={() => { setTab("supplier"); setError(null); }}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === "supplier" ? "bg-white text-amber-800 shadow-xs border border-slate-200" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Register Store</span>
          </button>
          <button
            onClick={() => { setTab("rider"); setError(null); }}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === "rider" ? "bg-white text-sky-800 shadow-xs border border-slate-200" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Join Fleet</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium">
              {successMessage}
            </div>
          )}

          {tab === "login" && (
            <div className="space-y-4">
              <form onSubmit={handleSupabaseEmailAuth} className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>{emailMode === "signin" ? "Email Sign In (Supabase)" : "Create Account (Supabase)"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setEmailMode(emailMode === "signin" ? "signup" : "signin"); setError(null); }}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {emailMode === "signin" ? "New? Create account" : "Have an account? Sign in"}
                  </button>
                </div>
                {emailMode === "signup" && (
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-emerald-600"
                  />
                )}
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-emerald-600"
                  />
                </div>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 characters)"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>{emailMode === "signin" ? "Sign In with Email" : "Create Account"}</span>
                </button>
                <p className="text-[11px] text-center text-slate-500">
                  Stay signed in automatically on this device until you click Sign Out.
                </p>
              </form>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="flex-shrink mx-3 text-[11px] text-slate-400 uppercase font-semibold">
                  Or Mobile OTP
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="e.g. Priya Nair"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">10-Digit Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono focus:outline-emerald-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Send Verification OTP</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                    Enter the verification code sent to <strong className="font-mono">{phone}</strong>.
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Verification Code *</label>
                    <input
                      type="text"
                      required
                      maxLength={8}
                      inputMode="numeric"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="Enter code"
                      className="w-full px-3 py-2 text-center font-mono text-sm font-bold tracking-widest rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                        setError(null);
                      }}
                      className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                    >
                      Change Phone
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verify & Sign In</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {tab === "supplier" && (
            <form onSubmit={handleRegisterSupplier} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Shop / Store Name *</label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Sri Sai Supermart"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Owner Name *</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Karthik Rao"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={suppPhone}
                    onChange={(e) => setSuppPhone(e.target.value)}
                    placeholder="+91 98480 00112"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">City & PIN Code *</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      value={suppCity}
                      onChange={(e) => setSuppCity(e.target.value)}
                      className="w-1/2 px-2 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={suppPin}
                      onChange={(e) => setSuppPin(e.target.value)}
                      className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Store Street Address *</label>
                  <input
                    type="text"
                    required
                    value={suppAddress}
                    onChange={(e) => setSuppAddress(e.target.value)}
                    placeholder="Shop 12, Jubilee Hills Road No. 36"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Business Email (Optional)</label>
                  <input
                    type="email"
                    value={suppEmail}
                    onChange={(e) => setSuppEmail(e.target.value)}
                    placeholder="store@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">FSSAI License</label>
                  <input
                    type="text"
                    value={fssai}
                    onChange={(e) => setFssai(e.target.value)}
                    placeholder="13622011..."
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="36AAEC..."
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Trade License</label>
                  <input
                    type="text"
                    value={tradeLicense}
                    onChange={(e) => setTradeLicense(e.target.value)}
                    placeholder="GHMC/2026/..."
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                <strong>One-Time Shop Activation Fee: ₹499</strong> · After successful Razorpay payment, your shop goes live immediately and you can manage products or add more shops anytime.
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Pay ₹499 & Activate My Shop</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {tab === "rider" && (
            <form onSubmit={handleRegisterRider} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={riderName}
                    onChange={(e) => setRiderName(e.target.value)}
                    placeholder="e.g. Mahesh Babu"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={riderPhone}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    placeholder="+91 99881 22334"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vehicle Type *</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as DeliveryPartner["vehicleType"])}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="ev_scooter">EV Scooter</option>
                    <option value="bike">Motorbike</option>
                    <option value="bicycle">Electric Bicycle</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vehicle Reg No. *</label>
                  <input
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="TS 09 EQ 9988"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Driving License *</label>
                  <input
                    type="text"
                    required
                    value={drivingLicense}
                    onChange={(e) => setDrivingLicense(e.target.value)}
                    placeholder="TS-09202300..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Aadhaar Last 4 Digits (Masked) *</label>
                  <input
                    type="text"
                    required
                    value={aadhaar}
                    onChange={(e) => setAadhaar(e.target.value)}
                    placeholder="XXXX-XXXX-4412"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                <strong>Verification Required:</strong> New delivery partners start as <strong>Pending Verification</strong>. Omnibazaar reviews your Driving License, vehicle RC, and masked Aadhaar before enabling deliveries. For privacy, only the last 4 digits of Aadhaar are stored.
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Submit Details for Verification</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>

      <RazorpayModal
        isOpen={supplierPayOpen}
        amount={499}
        customerName={ownerName || "Partner Owner"}
        customerPhone={suppPhone || "+91 98480 00000"}
        orderSummary={{
          itemsCount: 1,
          subtotal: 499,
          deliveryFee: 0,
          shopName: shopName || "New Partner Store",
          headline: "Supplier Shop Onboarding & Verification Fee",
        }}
        onClose={() => setSupplierPayOpen(false)}
        onPaymentSuccess={completeSupplierOnboardingAfterPayment}
      />
    </div>
  );
};
