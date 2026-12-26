import React, { useState } from "react";
import { Lock, ArrowLeft, Mail, KeyRound, ShieldCheck } from "lucide-react";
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
        setError(result.error || "Access Denied. You are not authorized.");
        return;
      }
      onAuthorized(result.user);
    } catch {
      await logoutOwnerSession().catch(() => {});
      setError("Unable to reach Supabase Auth. Try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101815] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#FAF7F2] rounded-2xl border border-[#E7E0D3] shadow-2xl overflow-hidden">
        <div className="bg-[#0B3B2E] px-6 py-5 text-[#FAF7F2] flex items-center justify-between border-b border-[#D4AF6A]/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2]/10 border border-[#D4AF6A]/40 flex items-center justify-center text-[#D4AF6A]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-serif font-semibold">Owner Portal</h1>
              <p className="text-[11px] text-[#C8C0B4]">Supabase authorized owner sign-in</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRedirectHome()}
            className="text-xs text-[#D4AF6A] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold text-center"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-3">
            <div>
              <label className="block font-semibold text-[#171513] mb-1">Owner Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7A7369] absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter authorized owner email"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E7E0D3] bg-white text-[#171513] focus:outline-[#0B3B2E]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#171513] mb-1">Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7A7369] absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Supabase owner password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E7E0D3] bg-white text-[#171513] focus:outline-[#0B3B2E]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0B3B2E] hover:bg-[#145241] disabled:opacity-60 text-[#FAF7F2] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Lock className="w-4 h-4 text-[#D4AF6A]" />
              <span>{loading ? "Verifying with Supabase..." : "Sign In"}</span>
            </button>
          </form>

          <div className="flex items-start gap-2 rounded-xl bg-white border border-[#E7E0D3] p-3 text-[11px] text-[#544F48]">
            <ShieldCheck className="w-4 h-4 text-[#0B3B2E] shrink-0 mt-0.5" />
            <span>
              Sign in using the verified owner account created in your Supabase Authentication dashboard. Your session stays active securely in an HttpOnly cookie.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
