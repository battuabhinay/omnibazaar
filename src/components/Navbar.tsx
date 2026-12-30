import React, { useState } from "react";
import {
  ShoppingBag,
  ChevronDown,
  UserCheck,
  Truck,
  Store,
  LogIn,
  Settings,
} from "lucide-react";
import { t, type AppLanguage } from "../lib/i18n";
import type { UserRole, CartItem, User } from "../types/marketplace";

interface NavbarProps {
  currentRole: Exclude<UserRole, "admin">;
  canSwitchPortals: boolean;
  onRoleChange: (role: Exclude<UserRole, "admin">) => void;
  cartItems: CartItem[];
  onOpenCart: () => void;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenLegal: () => void;
  onOpenComplaints: () => void;
  isRealtimeConnected: boolean;
  currentUser?: User | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  language: AppLanguage;
  onOpenSettings: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRole,
  canSwitchPortals,
  onRoleChange,
  cartItems,
  onOpenCart,
  activeTab,
  onTabChange,
  onOpenLegal,
  onOpenComplaints,
  currentUser,
  onOpenAuth,
  language,
  onOpenSettings,
}) => {
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const roleLabels: Record<Exclude<UserRole, "admin">, { label: string; icon: React.ReactNode }> = {
    customer: { label: "Customer", icon: <UserCheck className="w-3.5 h-3.5 shrink-0" /> },
    supplier: { label: "Supplier", icon: <Store className="w-3.5 h-3.5 shrink-0" /> },
    delivery: { label: "Delivery", icon: <Truck className="w-3.5 h-3.5 shrink-0" /> },
  };

  // Only Suppliers are allowed to switch between Customer, Supplier, and Delivery portals.
  const renderRoleDropdown = (alignRight = true) => {
    if (!canSwitchPortals) return null;
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setRoleDropdownOpen((prev) => !prev)}
          className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-[#36322D] bg-white hover:bg-[#EEF1F5] rounded-lg transition-colors border border-[#E4E7EC] cursor-pointer whitespace-nowrap shrink-0"
          title="Switch portal view"
        >
          {roleLabels[currentRole].icon}
          <span>{roleLabels[currentRole].label}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#667085] shrink-0" />
        </button>

        {roleDropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setRoleDropdownOpen(false)}
              aria-hidden="true"
            />
            <div
              className={`absolute ${alignRight ? "right-0" : "left-0"} mt-2 w-48 bg-white rounded-xl shadow-lg border border-[#E4E7EC] py-1.5 z-50 animate-modal-in`}
            >
              {(["customer", "supplier", "delivery"] as const).map((role) => (
                <button
                  type="button"
                  key={role}
                  onClick={() => {
                    onRoleChange(role);
                    setRoleDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left cursor-pointer transition-colors ${
                    currentRole === role
                      ? "bg-[#F6F7F9] text-[#14284B] font-semibold"
                      : "text-[#49443E] hover:bg-[#F6F7F9]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {roleLabels[role].icon}
                    <span>{roleLabels[role].label} Portal</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F6F7F9]/95 backdrop-blur-md border-b border-[#E4E7EC]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            if (currentRole === "customer") onTabChange("home");
          }}
          aria-label="Omnibazaar home"
        className="flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer"
        >
          <img src="/logo-mark.png" alt="" className="h-7 sm:h-9 w-auto" />
          <img src="/logo-wordmark.png" alt="Omnibazaar" className="h-4 sm:h-5 w-auto" />
        </button>

        {/* Zone 2: Customer Navigation Links (hidden for Delivery and Supplier views) */}
        {currentRole === "customer" && (
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#475467]">
            {[
              { id: "home", label: t(language, "navStorefront") },
              { id: "categories", label: t(language, "navCategories") },
              { id: "shops", label: t(language, "navShops") },
              { id: "favorites", label: t(language, "navFavorites") },
              { id: "orders", label: t(language, "navOrders") },
            ].map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  activeTab === item.id
                    ? "text-[#14284B] font-semibold border-b border-[#D4560F]"
                    : "hover:text-[#111A2E]"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenComplaints}
              className="whitespace-nowrap shrink-0 hover:text-[#111A2E] transition-colors cursor-pointer py-1"
            >
              {t(language, "navSupport")}
            </button>
          </nav>
        )}

        {currentRole === "delivery" && (
          <span className="hidden sm:inline text-xs font-semibold tracking-wide text-[#14284B]">
            {t(language, "navDeliveryPortal")}
          </span>
        )}

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Desktop / Tablet Role Switcher (Suppliers only) */}
          <div className="hidden sm:block">{renderRoleDropdown(true)}</div>

          {/* Primary Cart Action (Customer view only) */}
          {currentRole === "customer" && (
            <button
              type="button"
              onClick={onOpenCart}
              className="flex items-center gap-1.5 sm:gap-2 h-9 px-2.5 sm:px-3.5 text-xs font-semibold text-[#F6F7F9] bg-[#14284B] hover:bg-[#213B6B] active:scale-95 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
              aria-label={t(language, "navBasket")}
            >
              <ShoppingBag className="w-4 h-4 text-[#FF8A3D] shrink-0" />
              <span className="hidden sm:inline">{t(language, "navBasket")}</span>
              {totalCartCount > 0 && (
                <span
                  key={totalCartCount}
                  className="bg-[#FF8A3D] text-[#111A2E] px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none animate-pop"
                >
                  {totalCartCount}
                </span>
              )}
            </button>
          )}

          {/* Settings Button (Language, Customer Care & Sign Out) */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-semibold text-[#111A2E] bg-white hover:bg-[#EEF1F5] active:scale-95 rounded-lg border border-[#E4E7EC] transition-all cursor-pointer whitespace-nowrap shrink-0"
            title={t(language, "navSettings")}
          >
            <Settings className="w-4 h-4 text-[#14284B] shrink-0" />
            <span className="hidden sm:inline">{t(language, "navSettings")}</span>
          </button>

          {/* Post-login Account Label or Sign In Button */}
          {currentUser ? (
            <span className="hidden md:flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-[#111A2E] bg-white rounded-lg border border-[#E4E7EC] whitespace-nowrap max-w-[140px] truncate">
              <UserCheck className="w-3.5 h-3.5 text-[#14284B] shrink-0" />
              <span className="truncate">{currentUser.fullName.split(" ")[0]}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 h-9 px-3 sm:px-3.5 text-xs font-semibold text-[#14284B] bg-white hover:bg-[#EEF1F5] active:scale-95 rounded-lg border border-[#14284B]/25 transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Sign in or register as Customer, Supplier, or Delivery Partner"
            >
              <LogIn className="w-3.5 h-3.5 text-[#14284B] shrink-0" />
              <span>{t(language, "navSignIn")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Secondary Navigation Row (Mobile & Tablet) */}
      {(currentRole === "customer" || canSwitchPortals) && (
        <div className="lg:hidden border-t border-[#EEF0F4] px-3 sm:px-6 py-2 flex items-center justify-between gap-3">
          {currentRole === "customer" ? (
            <div className="flex items-center gap-4 overflow-x-auto scrollbar-none text-xs font-medium text-[#475467] min-w-0">
              {[
                { id: "home", label: t(language, "navStorefront") },
                { id: "categories", label: t(language, "navCategories") },
                { id: "shops", label: t(language, "navShops") },
                { id: "favorites", label: t(language, "navFavorites") },
                { id: "orders", label: t(language, "navOrders") },
              ].map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`whitespace-nowrap shrink-0 py-0.5 cursor-pointer ${
                    activeTab === item.id
                      ? "text-[#14284B] font-semibold border-b border-[#D4560F]"
                      : "hover:text-[#111A2E]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenLegal}
                className="whitespace-nowrap shrink-0 py-0.5 hover:text-[#111A2E] cursor-pointer"
              >
                {t(language, "navPolicies")}
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#14284B] truncate">
              {currentRole === "supplier"
                ? t(language, "navSupplierPortal")
                : t(language, "navDeliveryPortal")}
            </span>
          )}

          {/* Mobile Role Switcher (Suppliers only) */}
          <div className="sm:hidden shrink-0">{renderRoleDropdown(true)}</div>
        </div>
      )}
    </header>
  );
};
