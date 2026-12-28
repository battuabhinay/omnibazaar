import React, { useState } from "react";
import {
  ShoppingBag,
  ChevronDown,
  UserCheck,
  Truck,
  Store,
  LogIn,
  LogOut,
} from "lucide-react";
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
  onSignOut,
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
          className="flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-[#36322D] bg-white hover:bg-[#F3EDE2] rounded-lg transition-colors border border-[#E7E0D3] cursor-pointer whitespace-nowrap shrink-0"
          title="Switch portal view"
        >
          {roleLabels[currentRole].icon}
          <span>{roleLabels[currentRole].label}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#7A7369] shrink-0" />
        </button>

        {roleDropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setRoleDropdownOpen(false)}
              aria-hidden="true"
            />
            <div
              className={`absolute ${alignRight ? "right-0" : "left-0"} mt-2 w-48 bg-white rounded-xl shadow-lg border border-[#E7E0D3] py-1.5 z-50 animate-modal-in`}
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
                      ? "bg-[#FAF7F2] text-[#0B3B2E] font-semibold"
                      : "text-[#49443E] hover:bg-[#FAF7F2]"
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
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E7E0D3]">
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
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#544F48]">
            {[
              { id: "home", label: "Storefront" },
              { id: "categories", label: "Categories" },
              { id: "shops", label: "Shops" },
              { id: "favorites", label: "Favorites" },
              { id: "orders", label: "My Orders" },
            ].map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  activeTab === item.id
                    ? "text-[#0B3B2E] font-semibold border-b border-[#B5893A]"
                    : "hover:text-[#171513]"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenComplaints}
              className="whitespace-nowrap shrink-0 hover:text-[#171513] transition-colors cursor-pointer py-1"
            >
              Support
            </button>
          </nav>
        )}

        {currentRole === "delivery" && (
          <span className="hidden sm:inline text-xs font-semibold tracking-wide text-[#0B3B2E]">
            Delivery Partner Portal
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
              className="flex items-center gap-1.5 sm:gap-2 h-9 px-2.5 sm:px-3.5 text-xs font-semibold text-[#FAF7F2] bg-[#0B3B2E] hover:bg-[#145241] active:scale-95 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Open Basket"
            >
              <ShoppingBag className="w-4 h-4 text-[#D4AF6A] shrink-0" />
              <span className="hidden sm:inline">Basket</span>
              {totalCartCount > 0 && (
                <span
                  key={totalCartCount}
                  className="bg-[#D4AF6A] text-[#171513] px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none animate-pop"
                >
                  {totalCartCount}
                </span>
              )}
            </button>
          )}

          {/* Post-login Account Label & Functional Sign Out Button */}
          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span className="hidden md:flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-[#171513] bg-white rounded-lg border border-[#E7E0D3] whitespace-nowrap max-w-[140px] truncate">
                <UserCheck className="w-3.5 h-3.5 text-[#0B3B2E] shrink-0" />
                <span className="truncate">{currentUser.fullName.split(" ")[0]}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 active:scale-95 rounded-lg border border-rose-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Sign out of your account"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 h-9 px-3 sm:px-3.5 text-xs font-semibold text-[#0B3B2E] bg-white hover:bg-[#F3EDE2] active:scale-95 rounded-lg border border-[#0B3B2E]/25 transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Sign in or register as Customer, Supplier, or Delivery Partner"
            >
              <LogIn className="w-3.5 h-3.5 text-[#0B3B2E] shrink-0" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Secondary Navigation Row (Mobile & Tablet) */}
      {(currentRole === "customer" || canSwitchPortals) && (
        <div className="lg:hidden border-t border-[#EFEAE0] px-3 sm:px-6 py-2 flex items-center justify-between gap-3">
          {currentRole === "customer" ? (
            <div className="flex items-center gap-4 overflow-x-auto scrollbar-none text-xs font-medium text-[#544F48] min-w-0">
              {[
                { id: "home", label: "Storefront" },
                { id: "categories", label: "Categories" },
                { id: "shops", label: "Shops" },
                { id: "favorites", label: "Favorites" },
                { id: "orders", label: "Orders" },
              ].map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`whitespace-nowrap shrink-0 py-0.5 cursor-pointer ${
                    activeTab === item.id
                      ? "text-[#0B3B2E] font-semibold border-b border-[#B5893A]"
                      : "hover:text-[#171513]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenLegal}
                className="whitespace-nowrap shrink-0 py-0.5 hover:text-[#171513] cursor-pointer"
              >
                Policies
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#0B3B2E] truncate">
              {roleLabels[currentRole].label} Portal
            </span>
          )}

          {/* Mobile Role Switcher (Suppliers only) */}
          <div className="sm:hidden shrink-0">{renderRoleDropdown(true)}</div>
        </div>
      )}
    </header>
  );
};
