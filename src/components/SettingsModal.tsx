import React, { useEffect } from "react";
import { X, Globe, Phone, Mail, MapPin, Clock, LogOut, LogIn, Settings } from "lucide-react";
import { t, type AppLanguage } from "../lib/i18n";
import type { StorefrontConfig, User } from "../types/marketplace";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  storefront: StorefrontConfig;
  currentUser: User | null;
  onSignOut: () => void;
  onOpenAuth: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  language,
  onChangeLanguage,
  storefront,
  currentUser,
  onSignOut,
  onOpenAuth,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const supportPhone = storefront.supportPhone || "+91 40 2345 6789";
  const supportTollFree = storefront.supportTollFree || "1800-FLASH-BAZAAR";
  const supportEmail = storefront.supportEmail || "support@omnibazaar.in";
  const supportAddress =
    storefront.supportAddress || "HITEC City, Hyderabad, Telangana 500081";
  const supportHours = storefront.supportHours || "24/7 Active";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1713]/70 backdrop-blur-xs animate-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#F6F7F9] rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-[#E4E7EC] max-h-[90vh] flex flex-col animate-modal-in">
        {/* Header */}
        <div className="px-6 py-5 bg-[#14284B] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-[#FF8A3D]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">{t(language, "settingsTitle")}</h2>
              <p className="text-[11px] text-[#CBD2DE]">{t(language, "settingsSubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* 1. Language Switcher */}
          <div className="bg-white rounded-2xl border border-[#E4E7EC] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#14284B]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111A2E]">
                {t(language, "settingsLanguage")}
              </h3>
            </div>
            <p className="text-[11px] text-[#667085]">{t(language, "settingsLanguageHint")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeLanguage("en")}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  language === "en"
                    ? "bg-[#14284B] text-white border-[#14284B] shadow-xs"
                    : "bg-[#F6F7F9] text-[#111A2E] border-[#D0D5DD] hover:border-[#14284B]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage("te")}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  language === "te"
                    ? "bg-[#14284B] text-white border-[#14284B] shadow-xs"
                    : "bg-[#F6F7F9] text-[#111A2E] border-[#D0D5DD] hover:border-[#14284B]"
                }`}
              >
                తెలుగు (Telugu)
              </button>
            </div>
          </div>

          {/* 2. Customer Care Details */}
          <div className="bg-white rounded-2xl border border-[#E4E7EC] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#D4560F]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111A2E]">
                {t(language, "settingsCustomerCare")}
              </h3>
            </div>
            <div className="space-y-2.5 text-xs">
              <a
                href={`tel:${supportPhone.replace(/[^\d+]/g, "")}`}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F7F9] hover:bg-[#EEF0F4] transition-colors"
              >
                <span className="text-[#667085]">{t(language, "settingsHelpline")}</span>
                <span className="font-mono font-bold text-[#14284B]">{supportPhone}</span>
              </a>
              <a
                href={`tel:${supportTollFree.replace(/[^\d+]/g, "")}`}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F7F9] hover:bg-[#EEF0F4] transition-colors"
              >
                <span className="text-[#667085]">{t(language, "settingsTollFree")}</span>
                <span className="font-mono font-bold text-[#14284B]">{supportTollFree}</span>
              </a>
              <a
                href={`mailto:${supportEmail}`}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F7F9] hover:bg-[#EEF0F4] transition-colors"
              >
                <span className="text-[#667085] flex items-center gap-1.5 shrink-0">
                  <Mail className="w-3.5 h-3.5" />
                  {t(language, "settingsEmail")}
                </span>
                <span className="font-semibold text-[#14284B] truncate">{supportEmail}</span>
              </a>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F6F7F9]">
                <span className="text-[#667085] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {t(language, "settingsHours")}
                </span>
                <span className="font-semibold text-[#111A2E]">{supportHours}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F6F7F9] space-y-0.5">
                <span className="text-[#667085] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {t(language, "settingsAddress")}
                </span>
                <p className="font-medium text-[#111A2E] pl-5">{supportAddress}</p>
              </div>
            </div>
          </div>

          {/* 3. Account / Sign Out */}
          <div className="bg-white rounded-2xl border border-[#E4E7EC] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111A2E]">
              {t(language, "settingsAccount")}
            </h3>
            {currentUser ? (
              <div className="space-y-3">
                <div className="text-xs">
                  <p className="font-bold text-[#111A2E]">{currentUser.fullName}</p>
                  <p className="text-[#667085]">
                    {currentUser.email || currentUser.phone} · {currentUser.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t(language, "navSignOut")}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4 text-[#FF8A3D]" />
                <span>{t(language, "navSignIn")}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
