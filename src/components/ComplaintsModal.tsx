import React, { useState } from "react";
import { HelpCircle, Send, CheckCircle2, AlertCircle, X, Clock } from "lucide-react";
import type { CustomerComplaint } from "../types/marketplace";

interface ComplaintsModalProps {
  isOpen: boolean;
  onClose: () => void;
  complaints: CustomerComplaint[];
  onCreateComplaint: (data: {
    category: CustomerComplaint["category"];
    subject: string;
    message: string;
    orderNumber?: string;
  }) => void;
}

export const ComplaintsModal: React.FC<ComplaintsModalProps> = ({
  isOpen,
  onClose,
  complaints,
  onCreateComplaint,
}) => {
  const [activeTab, setActiveTab] = useState<"new" | "history">("new");
  const [category, setCategory] = useState<CustomerComplaint["category"]>("late_delivery");
  const [orderNumber, setOrderNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;

    onCreateComplaint({
      category,
      orderNumber: orderNumber.trim() || undefined,
      subject,
      message,
    });

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setActiveTab("history");
      setSubject("");
      setMessage("");
      setOrderNumber("");
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#121614]/70 backdrop-blur-xs animate-backdrop-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-[#E7E0D3] max-h-[90vh] flex flex-col animate-modal-in">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#145241] flex items-center justify-between bg-[#0B3B2E] text-[#FAF7F2]">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#D4AF6A] shrink-0" />
            <div>
              <h2 className="font-serif text-lg font-semibold leading-tight">Customer Grievance & Support Desk</h2>
              <p className="text-[11px] text-[#E8CF96]/90">Consumer Protection Redressal System</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support desk"
            className="text-[#FAF7F2]/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E7E0D3] bg-[#FAF7F2] px-4 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("new")}
            className={`py-2 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
              activeTab === "new"
                ? "border-[#B5893A] text-[#0B3B2E]"
                : "border-transparent text-[#7A7369] hover:text-[#171513]"
            }`}
          >
            Raise New Grievance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`py-2 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === "history"
                ? "border-[#B5893A] text-[#0B3B2E]"
                : "border-transparent text-[#7A7369] hover:text-[#171513]"
            }`}
          >
            <span>My Support Tickets</span>
            {complaints.length > 0 && (
              <span className="bg-[#EFEAE0] text-[#0B3B2E] text-[10px] px-1.5 py-0.5 rounded-full font-mono tabular-nums">
                {complaints.length}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === "new" ? (
            submitted ? (
              <div className="p-8 text-center space-y-2.5 animate-fade-up">
                <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                  <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[#0B3B2E]/15 animate-success-ring" />
                  <CheckCircle2 className="relative w-12 h-12 text-[#0B3B2E] animate-check-pop" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#171513]">Grievance Ticket Registered</h3>
                <p className="text-xs text-[#7A7369] max-w-xs mx-auto leading-relaxed">
                  Your ticket has been logged into our audit system. Our designated Grievance Officer will review within 24 hours.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Grievance Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CustomerComplaint["category"])}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 bg-white"
                  >
                    <option value="late_delivery">Late Delivery (Exceeded 10 min window)</option>
                    <option value="damaged_item">Damaged or Leaking Item</option>
                    <option value="missing_item">Missing Item in Order Package</option>
                    <option value="payment_refund">Payment / Refund Issue</option>
                    <option value="supplier_issue">Supplier Product Quality Issue</option>
                    <option value="other">Other Inquiry / Feedback</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Order Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. SB-849201"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 font-mono focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subject / Summary *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief description of the issue"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Detailed Message *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Provide details regarding the order, items, or delivery partner..."
                    className="w-full text-xs p-3 rounded-lg border border-slate-300 focus:outline-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[#FAF7F2] bg-[#0B3B2E] hover:bg-[#145241] active:scale-[0.98] transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#D4AF6A]" />
                  <span>Submit Ticket to Grievance Desk</span>
                </button>
              </form>
            )
          ) : (
            /* Ticket History */
            <div className="space-y-3">
              {complaints.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No grievances raised yet. All your support tickets will appear here.
                </div>
              ) : (
                complaints.map((comp) => (
                  <div
                    key={comp.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{comp.subject}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                          comp.status === "resolved"
                            ? "bg-emerald-100 text-emerald-800"
                            : comp.status === "under_review"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {comp.status.replace("_", " ")}
                      </span>
                    </div>

                    {comp.orderNumber && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Order Ref: #{comp.orderNumber}
                      </p>
                    )}

                    <p className="text-slate-600 text-[11px] leading-relaxed">{comp.message}</p>

                    {comp.resolutionNotes && (
                      <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-100 text-[11px] text-emerald-900">
                        <strong className="block">Resolution Notes:</strong>
                        <span>{comp.resolutionNotes}</span>
                      </div>
                    )}

                    <span className="text-[10px] text-slate-400 block">
                      Submitted: {new Date(comp.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
