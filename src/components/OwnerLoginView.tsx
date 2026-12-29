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
} from "lucide-react";
import { loginOwner, logoutOwnerSession } from "../lib/api";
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
      const result = await loginOwner(email.trim(), password);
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
        className="pointer-events-none absolute -bottom-32 right-0 w-96 h-96 rounded-full bg-[#FF8A3D]/10 blur-3xl"
      />

      <div className="relative w-full max-w-[420px] animate-modal-in">
        {/* Back link */}
        <button
          type="button"
          onClick={() => onRedirectHome()}
          className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#CBD2DE] hover:text-[#FF8A3D] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Omnibazaar</span>
        </button>

        {/* Card */}
        <div className="bg-[#F6F7F9] rounded-3xl border border-[#E4E7EC] shadow-[0_28px_80px_rgba(0,0,0,0.5)] overflow-hidden">
          {/* Header */}
          <div className="bg-[#14284B] px-7 py-6 text-[#F6F7F9] border-b border-[#FF8A3D]/35 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#FF8A3D]/15 blur-2xl"
            />
            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9]/10 border border-[#FF8A3D]/45 flex items-center justify-center text-[#FF8A3D] shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="inline-flex bg-white rounded-lg px-2 py-1">
                <img src="/logo-wordmark.png" alt="Omnibazaar" className="h-3.5 w-auto" />
              </div>
                <h1 className="font-serif text-[26px] leading-tight font-semibold tracking-tight text-[#F6F7F9]">
                  Owner Portal
                </h1>
                <p className="text-[12px] text-[#CBD2DE]">Authorized marketplace sign-in</p>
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
                  className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475467] mb-1.5"
                >
                  Owner Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@omnibazaar.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DED6C8] bg-white text-[#111A2E] placeholder:text-[#98A2B3] text-[13px] transition-colors focus:outline-none focus:border-[#14284B] focus:ring-2 focus:ring-[#14284B]/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#475467] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#98A2B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DED6C8] bg-white text-[#111A2E] placeholder:text-[#98A2B3] text-[13px] transition-colors focus:outline-none focus:border-[#14284B] focus:ring-2 focus:ring-[#14284B]/10"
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
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#14284B] hover:bg-[#213B6B] disabled:opacity-60 text-[#F6F7F9] text-[13px] font-semibold tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm hover:shadow"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-[#FF8A3D]" />
                    <span>Sign In to Portal</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-start gap-2.5 rounded-2xl bg-white border border-[#E4E7EC] p-3.5 text-[11px] text-[#475467] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#14284B] shrink-0 mt-0.5" />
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
