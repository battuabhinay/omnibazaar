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
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  User as UserIcon,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { RazorpayModal } from "./RazorpayModal";
import { t, type AppLanguage } from "../lib/i18n";
import type { User, SupplierProfile, DeliveryPartner, UserRole } from "../types/marketplace";

interface AuthOnboardingModalProps {
  isOpen: boolean;
  initialMode?: "login" | "supplier" | "rider";
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onClose: () => void;
  onAuthenticated: (
    user: User,
    role: UserRole,
    profiles?: { supplierProfile?: SupplierProfile | null; riderProfile?: DeliveryPartner | null }
  ) => void;
  onSupplierRegistered: (supplier: SupplierProfile) => void;
  onRiderRegistered: (rider: DeliveryPartner) => void;
}

interface AuthConfig {
  emailEnabled: boolean;
  googleEnabled: boolean;
  phoneEnabled: boolean;
  signupEnabled: boolean;
}

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 rounded-xl border border-[#DED6C8] bg-white text-[#111A2E] placeholder:text-[#98A2B3] text-[13px] transition-colors focus:outline-none focus:border-[#14284B] focus:ring-2 focus:ring-[#14284B]/10";

const LABEL_CLASS =
  "block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475467] mb-1.5";

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  isOpen,
  initialMode = "login",
  language,
  onChangeLanguage,
  onClose,
  onAuthenticated,
  onSupplierRegistered,
  onRiderRegistered,
}) => {
  const [tab, setTab] = useState<"login" | "supplier" | "rider">(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"email" | "phone">("email");
  const [googleLoading, setGoogleLoading] = useState(false);

  // Dynamically reflects which auth providers are live on the backend
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    emailEnabled: true,
    googleEnabled: false,
    phoneEnabled: false,
    signupEnabled: true,
  });

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialMode);
    setError(null);
    setSuccessMessage(null);
    setOtpSent(false);
    setEmailVerificationPending(false);
    setEmailOtp("");
    setShowPassword(false);
    setLoginMethod("email");
    setGoogleLoading(false);

    let active = true;
    fetch("/api/auth/config", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<AuthConfig> | null) => {
        if (!active || !data) return;
        setAuthConfig({
          emailEnabled: data.emailEnabled !== false,
          googleEnabled: data.googleEnabled === true,
          phoneEnabled: data.phoneEnabled === true,
          signupEnabled: data.signupEnabled !== false,
        });
      })
      .catch(() => {
        // Keep safe defaults if config check fails
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  // Email & Mobile OTP state
  const [custName, setCustName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailMode, setEmailMode] = useState<"signin" | "signup">("signin");
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [emailResendCooldown, setEmailResendCooldown] = useState(0);
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [phoneResendCooldown, setPhoneResendCooldown] = useState(0);

  useEffect(() => {
    if (emailResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setEmailResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailResendCooldown]);

  useEffect(() => {
    if (phoneResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setPhoneResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phoneResendCooldown]);

  // Supplier Onboarding state
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [suppPhone, setSuppPhone] = useState("");
  const [suppEmail, setSuppEmail] = useState("");
  const [suppPassword, setSuppPassword] = useState("");
  const [suppAddress, setSuppAddress] = useState("");
  const [suppCity, setSuppCity] = useState("Hyderabad");
  const [suppPin, setSuppPin] = useState("500081");
  const [fssai, setFssai] = useState("");
  const [gstin, setGstin] = useState("");
  const [tradeLicense, setTradeLicense] = useState("");

  // Rider Onboarding state
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [riderEmail, setRiderEmail] = useState("");
  const [riderPassword, setRiderPassword] = useState("");
  const [vehicleType, setVehicleType] = useState<DeliveryPartner["vehicleType"]>("ev_scooter");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [drivingLicense, setDrivingLicense] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [supplierPayOpen, setSupplierPayOpen] = useState(false);

  if (!isOpen) return null;

  const handleEmailAuth = async (e: React.FormEvent) => {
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
        setEmailVerificationPending(true);
        setEmailOtp("");
        setEmailResendCooldown(Number(data.resendAfterSeconds) || 60);
        setSuccessMessage(
          data.devCode
            ? `${data.message} (Test code: ${data.devCode})`
            : data.message ||
                "Account created! Enter the 6-digit verification code sent to your email."
        );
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
      } else if (res.status === 403 && data.verificationRequired) {
        setEmailVerificationPending(true);
        setEmailOtp("");
        setError(
          data.error || "Please verify your email address before signing in."
        );
      } else if (emailMode === "signup" && res.status === 409) {
        setEmailMode("signin");
        setSuccessMessage(
          data.error || "An account with this email already exists. Please enter your password to sign in."
        );
      } else {
        setError(data.error || "Unable to complete sign-in. Please check your details and try again.");
      }
    } catch {
      setError("Network error while connecting. Please check your internet and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/email/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: emailOtp.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        setEmailVerificationPending(false);
        setEmailOtp("");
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
        setError(data.error || "Invalid or expired verification code.");
      }
    } catch {
      setError("Network error while verifying email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmailOtp = async () => {
    if (emailResendCooldown > 0) return;
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/email/resend", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (data.alreadyVerified) {
          setEmailVerificationPending(false);
          setEmailMode("signin");
        }
        setEmailResendCooldown(Number(data.resendAfterSeconds) || 60);
        setSuccessMessage(
          data.devCode
            ? `${data.message} (Test code: ${data.devCode})`
            : data.message || "A new verification code has been sent."
        );
      } else {
        if (data.retryAfterSeconds) {
          setEmailResendCooldown(Number(data.retryAfterSeconds));
        }
        setError(data.error || "Could not resend verification code.");
      }
    } catch {
      setError("Network error while resending code.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMessage(null);
    setGoogleLoading(true);
    try {
      const res = await fetch("/api/auth/oauth/google", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          redirectTo: `${window.location.origin}${window.location.pathname}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.url) {
        window.location.assign(data.url);
        return;
      }
      setError(
        data.error || "Google sign-in is currently unavailable. Please sign in with your email and password."
      );
    } catch {
      setError("Network error while connecting to Google sign-in. Please try again.");
    } finally {
      setGoogleLoading(false);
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
        setPhoneResendCooldown(60);
        setSuccessMessage(
          data.devCode
            ? `Verification code sent! (Test code: ${data.devCode})`
            : "A verification code has been sent to your mobile number."
        );
      } else {
        if (data.retryAfterSeconds) {
          setPhoneResendCooldown(Number(data.retryAfterSeconds));
        }
        setError(data.error || "Failed to send verification code.");
      }
    } catch {
      setError("Network error while sending verification code.");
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
        setError(data.error || "Invalid or expired verification code.");
      }
    } catch {
      setError("Failed to verify code. Please try again.");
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
    if (ownerName.trim().length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{2,}$/.test(ownerName.trim())) {
      setError("Enter the shopkeeper's real full name exactly as on their Aadhaar card.");
      return;
    }
    if (suppPhone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!suppEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(suppEmail.trim())) {
      setError("Please enter a valid business email address to verify your shop account.");
      return;
    }
    if (suppPassword.length < 6) {
      setError("Please enter a password of at least 6 characters.");
      return;
    }
    if (!/^\d{6}$/.test(suppPin.trim())) {
      setError("Please enter a valid 6-digit PIN code.");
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
          shopName: shopName.trim(),
          ownerName: ownerName.trim(),
          phone: suppPhone.trim(),
          email: suppEmail.trim(),
          password: suppPassword,
          address: suppAddress.trim(),
          city: suppCity.trim(),
          pinCode: suppPin.trim(),
          fssaiNumber: fssai.trim(),
          gstinNumber: gstin.trim(),
          tradeLicenseNumber: tradeLicense.trim(),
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
    if (riderName.trim().length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{2,}$/.test(riderName.trim())) {
      setError("Enter your real full name exactly as on your Aadhaar card.");
      return;
    }
    if (!riderEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(riderEmail.trim())) {
      setError("Please enter a valid email address for your delivery partner account.");
      return;
    }
    if (riderPassword.length < 6) {
      setError("Please enter a password of at least 6 characters.");
      return;
    }
    if (riderPhone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/riders/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: riderName.trim(),
          phone: riderPhone.trim(),
          email: riderEmail.trim(),
          password: riderPassword,
          vehicleType,
          vehicleNumber: vehicleNumber.trim(),
          drivingLicense: drivingLicense.trim(),
          aadhaarNumber: aadhaar.trim(),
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

  const switchTab = (nextTab: "login" | "supplier" | "rider") => {
    setTab(nextTab);
    setError(null);
    setSuccessMessage(null);
  };

  const headerSubtitle =
    tab === "login"
      ? emailMode === "signup"
        ? "Create your Omnibazaar account in seconds"
        : "Sign in to your account for faster checkout & order tracking"
      : tab === "supplier"
      ? "Bring your neighborhood store online with Omnibazaar"
      : "Join our local delivery fleet and earn on every order";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1713]/75 backdrop-blur-sm animate-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-[#F6F7F9] rounded-3xl shadow-[0_28px_80px_rgba(7,20,16,0.45)] max-w-[460px] w-full overflow-hidden border border-[#E4E7EC] max-h-[92vh] flex flex-col animate-modal-in">
        {/* Classic Heritage Header */}
        <div className="relative px-6 pt-6 pb-5 bg-[#14284B] text-[#F6F7F9] border-b border-[#FF8A3D]/35 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#FF8A3D]/15 blur-2xl"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex bg-white rounded-lg px-2 py-1">
                <img src="/logo-wordmark.png" alt="Omnibazaar" className="h-3.5 w-auto" />
              </div>
              <h2
                id="auth-modal-title"
                className="font-serif text-[26px] leading-tight font-semibold tracking-tight text-[#F6F7F9]"
              >
                {tab === "login"
                  ? emailMode === "signup"
                    ? "Create Account"
                    : "Welcome Back"
                  : tab === "supplier"
                  ? "Partner Store"
                  : "Delivery Fleet"}
              </h2>
              <p className="text-[12px] text-[#CBD2DE] leading-relaxed">{headerSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign-in dialog"
              className="p-2 rounded-full text-[#CBD2DE] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Classic Segmented Tab Switcher */}
        <div className="px-5 pt-4 space-y-3 bg-[#F6F7F9]">
          {/* Language Selection for Customer, Shopkeeper & Delivery Partner */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#DDE1E8]">
            <span className="text-[11px] font-semibold text-[#475467]">
              {t(language, "authSelectLanguage")}
            </span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF0F4] border border-[#DDE1E8] gap-0.5">
              <button
                type="button"
                onClick={() => onChangeLanguage("en")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  language === "en"
                    ? "bg-[#14284B] text-white"
                    : "text-[#475467] hover:text-[#111A2E]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage("te")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  language === "te"
                    ? "bg-[#14284B] text-white"
                    : "text-[#475467] hover:text-[#111A2E]"
                }`}
              >
                తెలుగు
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#EFE9DD] border border-[#DDE1E8] gap-1 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => switchTab("login")}
              className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                tab === "login"
                  ? "bg-white text-[#14284B] shadow-sm border border-[#DDE1E8]"
                  : "text-[#6B645A] hover:text-[#111A2E]"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{t(language, "authTabSignIn")}</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("supplier")}
              className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                tab === "supplier"
                  ? "bg-white text-[#14284B] shadow-sm border border-[#DDE1E8]"
                  : "text-[#6B645A] hover:text-[#111A2E]"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{t(language, "authTabStore")}</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("rider")}
              className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                tab === "rider"
                  ? "bg-white text-[#14284B] shadow-sm border border-[#DDE1E8]"
                  : "text-[#6B645A] hover:text-[#111A2E]"
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{t(language, "authTabFleet")}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-[12px] font-medium leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-[#14284B] text-[12px] font-medium leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {tab === "login" && (
            <div className="space-y-4">
              {loginMethod === "email" ? (
                <>
                  {/* 1. Email & Password (or Email OTP Verification) */}
                  {emailVerificationPending ? (
                    <form onSubmit={handleVerifyEmailOtp} className="space-y-3.5">
                      <div className="p-3.5 rounded-2xl bg-[#F6F7F9] border border-[#DDE1E8] text-xs text-[#475467]">
                        Enter the 6-digit verification code sent to{" "}
                        <strong className="text-[#111A2E]">{email}</strong>.
                      </div>
                      <div>
                        <label htmlFor="auth-email-otp" className={LABEL_CLASS}>
                          Email Verification Code
                        </label>
                        <input
                          id="auth-email-otp"
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={6}
                          value={emailOtp}
                          onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter 6-digit code"
                          className={`${INPUT_CLASS} text-center tracking-[0.35em] font-mono text-base`}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading || emailOtp.length !== 6}
                        className="w-full py-3 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                            <span>Verifying email...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify Email &amp; Sign In</span>
                            <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                          </>
                        )}
                      </button>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <button
                          type="button"
                          onClick={handleResendEmailOtp}
                          disabled={loading || emailResendCooldown > 0}
                          className="font-semibold text-[#14284B] disabled:text-[#98A2B3] hover:underline cursor-pointer disabled:cursor-not-allowed"
                        >
                          {emailResendCooldown > 0
                            ? `Resend code in ${emailResendCooldown}s`
                            : "Resend verification code"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailVerificationPending(false);
                            setEmailOtp("");
                            setError(null);
                            setSuccessMessage(null);
                          }}
                          className="text-[#667085] hover:text-[#111A2E] cursor-pointer"
                        >
                          Change email
                        </button>
                      </div>
                    </form>
                  ) : (
                  <form onSubmit={handleEmailAuth} className="space-y-3.5">
                    {authConfig.signupEnabled && (
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EEF0F4] border border-[#DDE1E8] gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEmailMode("signin");
                            setError(null);
                            setSuccessMessage(null);
                          }}
                          className={`py-2 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                            emailMode === "signin"
                              ? "bg-white text-[#14284B] shadow-xs border border-[#DDE1E8]"
                              : "text-[#475467] hover:text-[#111A2E]"
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailMode("signup");
                            setError(null);
                            setSuccessMessage(null);
                          }}
                          className={`py-2 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                            emailMode === "signup"
                              ? "bg-white text-[#14284B] shadow-xs border border-[#DDE1E8]"
                              : "text-[#475467] hover:text-[#111A2E]"
                          }`}
                        >
                          Create Account
                        </button>
                      </div>
                    )}

                    {emailMode === "signup" && (
                      <div>
                        <label htmlFor="auth-fullname" className={LABEL_CLASS}>
                          Full Name
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-fullname"
                            type="text"
                            autoComplete="name"
                            value={custName}
                            onChange={(e) => setCustName(e.target.value)}
                            placeholder="e.g. Priya Nair"
                            className={`${INPUT_CLASS} pl-10`}
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className={LABEL_CLASS}>
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className={`${INPUT_CLASS} pl-10`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-password" className={LABEL_CLASS}>
                        Password
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={6}
                          autoComplete={emailMode === "signup" ? "new-password" : "current-password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            emailMode === "signup" ? "Minimum 6 characters" : "Enter your password"
                          }
                          className={`${INPUT_CLASS} pl-10 pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#111A2E] p-1 rounded-md cursor-pointer transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || googleLoading}
                      className="w-full py-3 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm hover:shadow"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                          <span>{emailMode === "signin" ? "Signing in..." : "Creating account..."}</span>
                        </>
                      ) : (
                        <>
                          <span>{emailMode === "signin" ? "Continue with Email" : "Create Account"}</span>
                          <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                        </>
                      )}
                    </button>
                  </form>
                  )}

                  {!emailVerificationPending && (
                  <>
                    {/* Divider */}
                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-[#DDE1E8]" />
                      <span className="flex-shrink mx-3 text-[10px] text-[#8A8275] uppercase tracking-[0.14em] font-semibold">
                        Or continue with
                      </span>
                      <div className="flex-grow border-t border-[#DDE1E8]" />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={loading || googleLoading}
                        className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F5F0E6] disabled:opacity-60 border border-[#D0D5DD] text-[#111A2E] text-[13px] font-semibold flex items-center justify-center gap-2.5 cursor-pointer transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                      >
                        {googleLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#14284B]" />
                        ) : (
                          <GoogleIcon />
                        )}
                        <span>{googleLoading ? "Connecting to Google..." : "Continue with Google (Customers Only)"}</span>
                      </button>
                      <p className="text-[11px] text-center text-[#6B645A]">
                        Google sign-in &amp; Create Account are for customers only. Existing shopkeepers and delivery partners can sign in above with their registered email &amp; password.
                      </p>
                    </div>
                  </>
                  )}
                </>
              ) : (
                /* 3. Phone Number & OTP View */
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-2.5">
                    <span className="text-[12px] font-semibold text-[#111A2E] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#14284B]" />
                      <span>Sign in with Phone & OTP</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMethod("email");
                        setOtpSent(false);
                        setOtp("");
                        setError(null);
                        setSuccessMessage(null);
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#14284B] hover:text-[#213B6B] cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>All options</span>
                    </button>
                  </div>

                  {!authConfig.phoneEnabled && (
                    <div className="p-3 rounded-2xl bg-[#F6EFE2] border border-[#E5D4B3] text-[11.5px] text-[#544424] leading-relaxed">
                      SMS verification is currently being enabled. You can sign in right away using{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod("email");
                          setError(null);
                          setSuccessMessage(null);
                        }}
                        className="font-semibold underline underline-offset-2 text-[#14284B] cursor-pointer"
                      >
                        Email & Password
                      </button>
                      .
                    </div>
                  )}

                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-3.5">
                      <div>
                        <label htmlFor="auth-phone-name" className={LABEL_CLASS}>
                          Full Name (Optional)
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-phone-name"
                            type="text"
                            autoComplete="name"
                            value={custName}
                            onChange={(e) => setCustName(e.target.value)}
                            placeholder="e.g. Priya Nair"
                            className={`${INPUT_CLASS} pl-10`}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="auth-phone" className={LABEL_CLASS}>
                          10-Digit Mobile Number
                        </label>
                        <div className="relative">
                          <Smartphone className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-phone"
                            type="tel"
                            required
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`${INPUT_CLASS} pl-10 font-mono`}
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                            <span>Sending OTP...</span>
                          </>
                        ) : (
                          <>
                            <span>Send Verification OTP</span>
                            <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                      <div className="p-3 rounded-xl bg-white border border-[#DDE1E8] text-[12px] text-[#475467]">
                        Enter the code sent to{" "}
                        <strong className="font-mono text-[#111A2E]">{phone}</strong>.
                      </div>
                      <div>
                        <label htmlFor="auth-otp" className={LABEL_CLASS}>
                          Verification Code
                        </label>
                        <input
                          id="auth-otp"
                          type="text"
                          required
                          maxLength={8}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          placeholder="Enter OTP code"
                          className={`${INPUT_CLASS} text-center font-mono text-[16px] font-bold tracking-[0.35em]`}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtp("");
                            setError(null);
                            setSuccessMessage(null);
                          }}
                          className="px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] bg-white hover:bg-[#EEF1F5] text-[#475467] text-[12px] font-semibold cursor-pointer transition-colors"
                        >
                          Change Number
                        </button>
                        <button
                          type="submit"
                          disabled={loading}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {loading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-[#FF8A3D]" />
                          )}
                          <span>Verify & Sign In</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => handleSendOtp(e as unknown as React.FormEvent)}
                          disabled={loading || phoneResendCooldown > 0}
                          className="font-semibold text-[#14284B] disabled:text-[#98A2B3] hover:underline cursor-pointer disabled:cursor-not-allowed"
                        >
                          {phoneResendCooldown > 0
                            ? `Resend OTP in ${phoneResendCooldown}s`
                            : "Resend OTP"}
                        </button>
                      </div>
                    </form>
                  )}

                  <>
                    {/* Quick switch to Google */}
                    <div className="relative flex items-center py-0.5">
                      <div className="flex-grow border-t border-[#DDE1E8]" />
                      <span className="flex-shrink mx-3 text-[10px] text-[#8A8275] uppercase tracking-[0.14em] font-semibold">
                        Or
                      </span>
                      <div className="flex-grow border-t border-[#DDE1E8]" />
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={loading || googleLoading}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F5F0E6] disabled:opacity-60 border border-[#D0D5DD] text-[#111A2E] text-[13px] font-semibold flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
                    >
                      {googleLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#14284B]" />
                      ) : (
                        <GoogleIcon />
                      )}
                      <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
                    </button>
                  </>
                </div>
              )}

              {/* Subtle Trust Footer */}
              <div className="pt-3 border-t border-[#EAE3D5] flex items-center gap-2.5 text-[11px] text-[#6B645A]">
                <ShieldCheck className="w-4 h-4 text-[#14284B] shrink-0" />
                <span>
                  Your session stays securely active on this device until you sign out.
                </span>
              </div>
            </div>
          )}

          {tab === "supplier" && (
            <form onSubmit={handleRegisterSupplier} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="supp-shop" className={LABEL_CLASS}>
                    Shop / Store Name *
                  </label>
                  <input
                    id="supp-shop"
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Sri Sai Supermart"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="supp-owner" className={LABEL_CLASS}>
                    Real Name (as on Aadhaar Card) *
                  </label>
                  <input
                    id="supp-owner"
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Karthik Rao"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="supp-phone" className={LABEL_CLASS}>
                    Mobile Number *
                  </label>
                  <input
                    id="supp-phone"
                    type="tel"
                    required
                    value={suppPhone}
                    onChange={(e) => setSuppPhone(e.target.value)}
                    placeholder="+91 98480 00112"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="supp-city" className={LABEL_CLASS}>
                    City & PIN Code *
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="supp-city"
                      type="text"
                      required
                      value={suppCity}
                      onChange={(e) => setSuppCity(e.target.value)}
                      className={`${INPUT_CLASS} w-3/5`}
                    />
                    <input
                      type="text"
                      required
                      maxLength={6}
                      aria-label="PIN Code"
                      value={suppPin}
                      onChange={(e) => setSuppPin(e.target.value)}
                      className={`${INPUT_CLASS} w-2/5 font-mono`}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="supp-address" className={LABEL_CLASS}>
                  Store Street Address *
                </label>
                <input
                  id="supp-address"
                  type="text"
                  required
                  value={suppAddress}
                  onChange={(e) => setSuppAddress(e.target.value)}
                  placeholder="Shop 12, Jubilee Hills Road No. 36"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="supp-email" className={LABEL_CLASS}>
                    Shopkeeper Email *
                  </label>
                  <input
                    id="supp-email"
                    type="email"
                    required
                    value={suppEmail}
                    onChange={(e) => setSuppEmail(e.target.value)}
                    placeholder="store@example.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="supp-password" className={LABEL_CLASS}>
                    Password (min 6 chars) *
                  </label>
                  <input
                    id="supp-password"
                    type="password"
                    required
                    minLength={6}
                    value={suppPassword}
                    onChange={(e) => setSuppPassword(e.target.value)}
                    placeholder="Create password"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="supp-fssai" className={LABEL_CLASS}>
                    FSSAI
                  </label>
                  <input
                    id="supp-fssai"
                    type="text"
                    value={fssai}
                    onChange={(e) => setFssai(e.target.value)}
                    placeholder="13622..."
                    className={`${INPUT_CLASS} px-2.5 font-mono text-[12px]`}
                  />
                </div>
                <div>
                  <label htmlFor="supp-gstin" className={LABEL_CLASS}>
                    GSTIN
                  </label>
                  <input
                    id="supp-gstin"
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="36AA..."
                    className={`${INPUT_CLASS} px-2.5 font-mono text-[12px]`}
                  />
                </div>
                <div>
                  <label htmlFor="supp-trade" className={LABEL_CLASS}>
                    Trade Lic.
                  </label>
                  <input
                    id="supp-trade"
                    type="text"
                    value={tradeLicense}
                    onChange={(e) => setTradeLicense(e.target.value)}
                    placeholder="GHMC/..."
                    className={`${INPUT_CLASS} px-2.5 font-mono text-[12px]`}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F6EFE2] border border-[#E5D4B3] text-[11px] text-[#544424] leading-relaxed">
                <strong>One-Time Shop Activation Fee: ₹499</strong> — After payment confirmation,
                your store goes live right away so you can list products and accept orders.
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                ) : (
                  <>
                    <span>Pay ₹499 & Activate My Shop</span>
                    <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                  </>
                )}
              </button>
              <p className="text-center text-[11px] text-[#6B645A]">
                Already registered your shop?{" "}
                <button
                  type="button"
                  onClick={() => {
                    switchTab("login");
                    setEmailMode("signin");
                  }}
                  className="font-semibold text-[#14284B] underline underline-offset-2 cursor-pointer"
                >
                  Sign in with email &amp; password
                </button>
              </p>
            </form>
          )}

          {tab === "rider" && (
            <form onSubmit={handleRegisterRider} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rider-name" className={LABEL_CLASS}>
                    Real Name (as on Aadhaar Card) *
                  </label>
                  <input
                    id="rider-name"
                    type="text"
                    required
                    value={riderName}
                    onChange={(e) => setRiderName(e.target.value)}
                    placeholder="e.g. Mahesh Babu"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="rider-phone" className={LABEL_CLASS}>
                    Mobile Number *
                  </label>
                  <input
                    id="rider-phone"
                    type="tel"
                    required
                    value={riderPhone}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    placeholder="+91 99881 22334"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rider-email" className={LABEL_CLASS}>
                    Email Address *
                  </label>
                  <input
                    id="rider-email"
                    type="email"
                    required
                    value={riderEmail}
                    onChange={(e) => setRiderEmail(e.target.value)}
                    placeholder="rider@example.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="rider-password" className={LABEL_CLASS}>
                    Password (min 6 chars) *
                  </label>
                  <input
                    id="rider-password"
                    type="password"
                    required
                    minLength={6}
                    value={riderPassword}
                    onChange={(e) => setRiderPassword(e.target.value)}
                    placeholder="Create password"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rider-vehicle" className={LABEL_CLASS}>
                    Vehicle Type *
                  </label>
                  <select
                    id="rider-vehicle"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as DeliveryPartner["vehicleType"])}
                    className={INPUT_CLASS}
                  >
                    <option value="ev_scooter">EV Scooter</option>
                    <option value="bike">Motorbike</option>
                    <option value="bicycle">Electric Bicycle</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rider-plate" className={LABEL_CLASS}>
                    Vehicle Reg No. *
                  </label>
                  <input
                    id="rider-plate"
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="TS 09 EQ 9988"
                    className={`${INPUT_CLASS} font-mono uppercase`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rider-dl" className={LABEL_CLASS}>
                    Driving License *
                  </label>
                  <input
                    id="rider-dl"
                    type="text"
                    required
                    value={drivingLicense}
                    onChange={(e) => setDrivingLicense(e.target.value)}
                    placeholder="TS-09202300..."
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="rider-aadhaar" className={LABEL_CLASS}>
                    Aadhaar (Last 4 Digits) *
                  </label>
                  <input
                    id="rider-aadhaar"
                    type="text"
                    required
                    value={aadhaar}
                    onChange={(e) => setAadhaar(e.target.value)}
                    placeholder="XXXX-XXXX-4412"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F6EFE2] border border-[#E5D4B3] text-[11px] text-[#544424] leading-relaxed">
                <strong>Verification Required:</strong> New partners start as{" "}
                <strong>Pending Verification</strong> while Omnibazaar reviews your Driving
                License, vehicle RC, and masked Aadhaar. Only the last 4 digits are stored.
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                ) : (
                  <>
                    <span>Submit Details for Verification</span>
                    <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                  </>
                )}
              </button>
              <p className="text-center text-[11px] text-[#6B645A]">
                Already registered as a delivery partner?{" "}
                <button
                  type="button"
                  onClick={() => {
                    switchTab("login");
                    setEmailMode("signin");
                  }}
                  className="font-semibold text-[#14284B] underline underline-offset-2 cursor-pointer"
                >
                  Sign in with email &amp; password
                </button>
              </p>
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
