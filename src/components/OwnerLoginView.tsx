import React, { useState } from "react";
import {
  Lock,
  ArrowLeft,
  Mail,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { loginOwnerWithSupabase, logoutOwnerSession } from "../lib/api";
import type { User } from "../types/marketplace";

interface OwnerLoginViewProps {
  onAuthorized: (user: User) => void;
  onRedirectHome: (message?: string) => void;
}

export const OwnerLoginView: React.FC<OwnerLoginViewProps> = ({
  onAuthorized,
  onRedirectHome,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await loginOwnerWithSupabase(email.trim(), password);
      if (!result.authorized) {
        await logoutOwnerSession().catch(() => {});
        setError(result.error || "Access denied. You are not authorized.");
        return;
      }
      onAuthorized(result.user);
    } catch {
      await logoutOwnerSession().catch(() => {});
      setError("Unable to reach the authentication service. Please try again shortly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-12 bg-[#0C1814] overflow-hidden">
      {/* Subtle heritage radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,#164838_0%,transparent_55%)] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 w-96 h-96 rounded-full bg-[#D4AF6A]/10 blur-3xl"
      />

      <div className="relative w-full max-w-[420px] animate-modal-in">
        {/* Back link */}
        <button
          type="button"
          onClick={() => onRedirectHome()}
          className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#CBD6D0] hover:text-[#D4AF6A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Omnibazaar</span>
        </button>

        {/* Card */}
        <div className="bg-[#FAF7F2] rounded-3xl border border-[#E7E0D3] shadow-[0_28px_80px_rgba(0,0,0,0.5)] overflow-hidden">
          {/* Header */}
          <div className="bg-[#0B3B2E] px-7 py-6 text-[#FAF7F2] border-b border-[#D4AF6A]/35 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#D4AF6A]/15 blur-2xl"
            />
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2]/10 border border-[#D4AF6A]/45 flex items-center justify-center text-[#D4AF6A] shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF6A]">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Omnibazaar</span>
                </div>
                <h1 className="font-serif text-[26px] leading-tight font-semibold tracking-tight text-[#FAF7F2]">
                  Owner Portal
                </h1>
                <p className="text-[12px] text-[#CBD6D0]">Authorized marketplace sign-in</p>
              </div>
            </div>
          </div>

          {/* Form Body */}
          <div className="p-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-[12px] font-medium leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="owner-email"
                  className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#544F48] mb-1.5"
                >
                  Owner Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9A9286] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@omnibazaar.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DED6C8] bg-white text-[#171513] placeholder:text-[#9A9286] text-[13px] transition-colors focus:outline-none focus:border-[#0B3B2E] focus:ring-2 focus:ring-[#0B3B2E]/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#544F48] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#9A9286] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DED6C8] bg-white text-[#171513] placeholder:text-[#9A9286] text-[13px] transition-colors focus:outline-none focus:border-[#0B3B2E] focus:ring-2 focus:ring-[#0B3B2E]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A7369] hover:text-[#171513] p-1 rounded-md cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#0B3B2E] hover:bg-[#145241] disabled:opacity-60 text-[#FAF7F2] text-[13px] font-semibold tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm hover:shadow"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF6A]" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-[#D4AF6A]" />
                    <span>Sign In to Portal</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-start gap-2.5 rounded-2xl bg-white border border-[#E7E0D3] p-3.5 text-[11px] text-[#544F48] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#0B3B2E] shrink-0 mt-0.5" />
              <span>
                Restricted to the verified marketplace owner account. Your session is stored
                securely in an encrypted cookie.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
