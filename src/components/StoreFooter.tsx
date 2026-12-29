import React from "react";
import { BrandLogo } from "./Navbar";

interface StoreFooterProps {
  onSelectCategoryKeyword?: (keyword: string) => void;
  onOpenSellerPortal?: () => void;
  onOpenDeliveryPortal?: () => void;
  onOpenAdminConsole?: () => void;
  onOpenLegal?: () => void;
  onOpenComplaints?: () => void;
  onGoHome?: () => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({
  onSelectCategoryKeyword,
  onOpenSellerPortal,
  onOpenDeliveryPortal,
  onOpenAdminConsole,
  onOpenLegal,
  onOpenComplaints,
  onGoHome,
}) => {
  return (
    <footer className="bg-white border-t border-[#E5E7EB] mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
          {/* Col 1: Brand */}
          <div className="col-span-2 sm:col-span-1 space-y-3">
            <BrandLogo onClick={onGoHome} />
            <p className="text-[#4B5563] leading-relaxed max-w-[230px]">
              Groceries, fresh produce, and daily essentials delivered in 10 minutes.
            </p>
          </div>

          {/* Col 2: Shop */}
          <div className="space-y-3">
            <h3 className="text-[13px] font-bold text-[#111827]">Shop</h3>
            <ul className="space-y-2 text-[#4B5563]">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategoryKeyword?.("fruit")}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Fresh Produce
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategoryKeyword?.("dairy")}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Dairy &amp; Eggs
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategoryKeyword?.("bakery")}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Bakery &amp; Bread
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Portals */}
          <div className="space-y-3">
            <h3 className="text-[13px] font-bold text-[#111827]">Portals</h3>
            <ul className="space-y-2 text-[#4B5563]">
              <li>
                <button
                  type="button"
                  onClick={onOpenSellerPortal}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Seller Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenDeliveryPortal}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Delivery Partner
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAdminConsole}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal & Support */}
          <div className="space-y-3">
            <h3 className="text-[13px] font-bold text-[#111827]">Legal &amp; Support</h3>
            <ul className="space-y-2 text-[#4B5563]">
              <li>
                <button
                  type="button"
                  onClick={onOpenLegal}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenLegal}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenLegal}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenComplaints}
                  className="hover:text-[#041447] cursor-pointer transition-colors"
                >
                  Contact Us
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
};
