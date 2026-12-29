import React, { useState, useEffect } from "react";
import { ShieldCheck, Scale, FileText, X, CheckCircle2 } from "lucide-react";

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  requireAcceptance?: boolean;
  pendingUserName?: string;
  onAccept?: () => void;
  onDecline?: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  requireAcceptance = false,
  pendingUserName,
  onAccept,
  onDecline,
}) => {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setChecked(false);
    }
  }, [isOpen, requireAcceptance]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101815]/75 backdrop-blur-xs">
      <div className="bg-[#F6F7F9] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-[#E4E7EC] max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#082B21] flex items-center justify-between bg-[#14284B] text-[#F6F7F9]">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#FF8A3D] shrink-0" />
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug">
                {requireAcceptance
                  ? "Terms & Conditions Acceptance"
                  : "Legal, Statutory & Compliance Framework"}
              </h2>
              <p className="text-[11px] text-[#FF8A3D]">
                {requireAcceptance
                  ? `Welcome${pendingUserName ? `, ${pendingUserName}` : ""} — Please review and accept once to access your account`
                  : "Omnibazaar Quick-Commerce Terms & Regulatory Declarations"}
              </p>
            </div>
          </div>
          {!requireAcceptance && (
            <button
              type="button"
              onClick={onClose}
              className="text-[#F6F7F9]/70 hover:text-[#F6F7F9] p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs text-[#49443E] leading-relaxed bg-white">
          {requireAcceptance && (
            <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#FF8A3D]/60 text-[#111A2E] text-xs">
              <strong>One-Time Notice:</strong> You only need to accept these Terms &amp; Conditions once when first signing into Omnibazaar. Your account will open immediately after you accept.
            </div>
          )}

          {/* Section 1: Financial & Cancellation Policy */}
          <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#14284B]/20 space-y-2">
            <h3 className="font-semibold text-[#14284B] text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#14284B] shrink-0" />
              1. Order Payments, Delivery Split &amp; Cancellation Rules
            </h3>
            <ul className="space-y-1.5 text-[#36322D]">
              <li>
                <strong>Transparent Revenue Split:</strong> For each confirmed prepaid order, ₹15 is allocated to the delivery partner, 5% goes to the platform company account, and the remaining order subtotal is settled to the fulfilling supplier.
              </li>
              <li>
                <strong>Rejection Before Acceptance:</strong> If a supplier declines an incoming order before accepting, the customer receives a 100% refund of items and delivery fee with zero supplier penalty.
              </li>
              <li>
                <strong>Cancellation After Confirmation:</strong> If a supplier cancels after accepting an order, the customer receives a full refund and a ₹20 platform penalty is recorded on the supplier ledger.
              </li>
            </ul>
          </div>

          {/* Section 2: Consumer Protection E-Commerce Rules 2020 */}
          <div className="space-y-2">
            <h3 className="font-semibold text-[#111A2E] text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#14284B] shrink-0" />
              2. Consumer Protection (E-Commerce) Rules 2020 &amp; Privacy
            </h3>
            <p>
              By accessing Omnibazaar, you agree to use your account lawfully, provide accurate delivery/contact details, and respect partner stores and delivery riders.
            </p>
            <div className="p-3 bg-[#F6F7F9] rounded-lg border border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
              <div>
                <span className="font-semibold block text-[#111A2E]">Designated Grievance Officer</span>
                <span>Rajesh Varma, VP Legal &amp; Operations</span>
              </div>
              <div>
                <span className="font-semibold block text-[#111A2E]">Support &amp; Grievance Email</span>
                <span className="font-mono">support@omnibazaar.in</span>
              </div>
              <div>
                <span className="font-semibold block text-[#111A2E]">Resolution SLA</span>
                <span>Acknowledgment within 48 hrs, resolution within 30 days</span>
              </div>
              <div>
                <span className="font-semibold block text-[#111A2E]">Marketplace Identity</span>
                <span>Omnibazaar Technologies India Pvt. Ltd.</span>
              </div>
            </div>
          </div>

          {/* Section 3: Food Safety & Hygiene */}
          <div className="space-y-2">
            <h3 className="font-semibold text-[#111A2E] text-sm flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#14284B] shrink-0" />
              3. Food Safety &amp; Product Quality Standards
            </h3>
            <ul className="list-disc list-inside space-y-1 text-[#475467] pl-1">
              <li>Partner merchants must maintain valid registrations and accurate product listings.</li>
              <li>Perishable groceries and dairy are transported in sealed, insulated food-grade pouches.</li>
              <li>Customers may report damaged, missing, or expired items through the 24/7 Support Desk.</li>
            </ul>
          </div>

          {/* Section 4: Legal Metrology */}
          <div className="space-y-2">
            <h3 className="font-semibold text-[#111A2E] text-sm flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#14284B] shrink-0" />
              4. Legal Metrology &amp; Pricing Transparency
            </h3>
            <ul className="list-disc list-inside space-y-1 text-[#475467] pl-1">
              <li>Maximum Retail Price (MRP) inclusive of all applicable taxes.</li>
              <li>Standardized Net Quantity and clear store billing before payment confirmation.</li>
              <li>Digital invoices available inside your order history.</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        {requireAcceptance ? (
          <div className="p-4 sm:p-5 bg-[#F6F7F9] border-t border-[#E4E7EC] space-y-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-[#111A2E]">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#14284B] rounded cursor-pointer shrink-0"
              />
              <span className="leading-snug">
                I have read and agree to the <strong>Omnibazaar Terms &amp; Conditions</strong>, privacy standards, and order/delivery policies.
              </span>
            </label>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={onDecline || onClose}
                className="w-full sm:w-auto px-4 py-2.5 rounded-lg text-xs font-semibold border border-[#E4E7EC] bg-white hover:bg-[#EEF1F5] text-[#475467] transition-colors cursor-pointer"
              >
                Decline &amp; Cancel Login
              </button>
              <button
                type="button"
                disabled={!checked}
                onClick={() => {
                  if (checked && onAccept) onAccept();
                }}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  checked
                    ? "bg-[#14284B] hover:bg-[#213B6B] text-[#F6F7F9] cursor-pointer active:scale-95"
                    : "bg-[#D8D1C4] text-[#667085] cursor-not-allowed"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-[#FF8A3D]" />
                <span>Accept &amp; Continue to Account</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 bg-[#F6F7F9] border-t border-[#E4E7EC] text-right">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#14284B] text-[#F6F7F9] hover:bg-[#213B6B] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
