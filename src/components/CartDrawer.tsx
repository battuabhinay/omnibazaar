import React from "react";
import {
  X,
  Trash2,
  Plus,
  Minus,
  MapPin,
  Clock,
  ArrowRight,
  Store,
  AlertTriangle,
} from "lucide-react";
import type { CartItem, CustomerAddress, SupplierProfile } from "../types/marketplace";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  suppliers: SupplierProfile[];
  currentAddress: CustomerAddress;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToPayment: (supplierId: string, combined?: boolean) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  suppliers,
  currentAddress,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToPayment,
}) => {
  if (!isOpen) return null;

  // Group items by supplier
  const groupedBySupplier = cartItems.reduce<Record<string, CartItem[]>>((acc, item) => {
    const sId = item.supplierId;
    if (!acc[sId]) acc[sId] = [];
    acc[sId].push(item);
    return acc;
  }, {});

  const supplierIds = Object.keys(groupedBySupplier);
  const isMultiSupplier = supplierIds.length > 1;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#101815]/65 backdrop-blur-xs animate-backdrop-in"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-[#F6F7F9] shadow-2xl flex flex-col border-l border-[#E4E7EC] animate-drawer-in">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#082B21] flex items-center justify-between bg-[#14284B] text-[#F6F7F9]">
            <div>
              <h2 className="font-serif text-xl font-semibold tracking-tight leading-snug">
                Your Basket
              </h2>
              <p className="text-[11px] text-[#FF8A3D]">
                {cartItems.length} {cartItems.length === 1 ? "item" : "items"} · 5–10 min delivery
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#F6F7F9]/75 hover:text-[#F6F7F9] hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close basket"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Delivery Location Bar in Cart */}
          <div className="p-3.5 bg-white border-b border-[#E4E7EC] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <MapPin className="w-4 h-4 text-[#14284B] shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-[#111A2E] block">
                  Delivering to {currentAddress.label}
                </span>
                <span className="text-[11px] text-[#667085] truncate block">
                  {currentAddress.addressLine1}, {currentAddress.city}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#14284B] whitespace-nowrap shrink-0">
              5–10 min
            </span>
          </div>

          {/* Multi-Supplier Combined Routing Banner */}
          {isMultiSupplier && (() => {
            const primarySupplierId = [...supplierIds].sort((a, b) => {
              const qtyA = groupedBySupplier[a].reduce((s, i) => s + i.quantity, 0);
              const qtyB = groupedBySupplier[b].reduce((s, i) => s + i.quantity, 0);
              return qtyB - qtyA;
            })[0];
            const primarySupplier = suppliers.find((s) => s.id === primarySupplierId);
            const combinedSubtotal = cartItems.reduce(
              (sum, i) => sum + i.product.price * i.quantity,
              0
            );
            const combinedTotal = combinedSubtotal + 20;
            return (
              <div className="p-3.5 bg-[#FFF8E7] border-b border-[#E6D19A] space-y-2.5 text-xs text-[#6B4E16]">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#D4560F] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Smart Multi-Store Pickup:</strong> Routed to{" "}
                    <strong>{primarySupplier?.shopName || "Primary Store"}</strong> (most items). Your delivery partner will also collect remaining items from{" "}
                    {supplierIds.length - 1} nearby {supplierIds.length - 1 === 1 ? "store" : "stores"} in one trip.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onProceedToPayment(primarySupplierId, true)}
                  className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-[#F6F7F9] bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Checkout Combined Order · ₹{combinedTotal} (Single ₹20 Fee)</span>
                  <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                </button>
              </div>
            );
          })()}

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {cartItems.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center animate-fade-up">
                <div className="w-16 h-16 rounded-full bg-white border border-[#E4E7EC] flex items-center justify-center text-[#D4560F] mb-3">
                  <Store className="w-7 h-7" />
                </div>
                <p className="font-serif text-lg font-semibold text-[#111A2E]">Your basket is empty</p>
                <p className="text-xs text-[#667085] mt-1 max-w-xs">
                  Explore fresh farm produce, dairy, bakery &amp; essentials delivered in 5–10 mins.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#14284B] text-[#F6F7F9] hover:bg-[#213B6B] active:scale-95 transition-all cursor-pointer"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              supplierIds.map((supplierId) => {
                const supplierItems = groupedBySupplier[supplierId];
                const supplier = suppliers.find((s) => s.id === supplierId);
                const subtotal = supplierItems.reduce(
                  (sum, i) => sum + i.product.price * i.quantity,
                  0
                );
                const deliveryFee = 20;
                const totalAmount = subtotal + deliveryFee;

                return (
                  <div
                    key={supplierId}
                    className="p-4 rounded-xl border border-[#E4E7EC] bg-white space-y-3.5 animate-fade-up"
                  >
                    {/* Supplier Shop Header */}
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#EEF0F4]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-lg bg-[#F6F7F9] text-[#14284B] border border-[#E4E7EC] shrink-0">
                          <Store className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#111A2E] block truncate">
                            {supplier?.shopName || "Local Partner Store"}
                          </span>
                          <span className="text-[11px] text-[#667085]">
                            {supplier?.fssaiNumber ? `License: ${supplier.fssaiNumber}` : "Verified Merchant"}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#14284B] flex items-center gap-1 whitespace-nowrap shrink-0">
                        <Clock className="w-3 h-3 text-[#D4560F]" />
                        5–10 min
                      </span>
                    </div>

                    {/* Items for this supplier */}
                    <div className="space-y-3">
                      {supplierItems.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <img
                              src={item.product.imageUrls[0]}
                              alt={item.product.name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-lg object-cover bg-[#F2F4F7] border border-[#E4E7EC] shrink-0"
                            />
                            <div className="truncate">
                              <p className="font-semibold text-[#111A2E] truncate">
                                {item.product.name}
                              </p>
                              <p className="text-[11px] text-[#667085]">
                                ₹{item.product.price} · {item.product.unit}
                              </p>
                            </div>
                          </div>

                          {/* Stepper & Total */}
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center bg-[#F6F7F9] rounded-lg p-0.5 border border-[#E4E7EC]">
                              <button
                                type="button"
                                onClick={() =>
                                  item.quantity === 1
                                    ? onRemoveItem(item.productId)
                                    : onUpdateQuantity(item.productId, item.quantity - 1)
                                }
                                className="w-6 h-6 flex items-center justify-center rounded text-[#14284B] hover:bg-white active:scale-90 transition-all cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                {item.quantity === 1 ? (
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                ) : (
                                  <Minus className="w-3 h-3" />
                                )}
                              </button>
                              <span
                                key={item.quantity}
                                className="w-6 text-center font-bold font-mono tabular-nums text-[#111A2E] animate-pop"
                              >
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQuantity(item.productId, item.quantity + 1)
                                }
                                disabled={item.quantity >= item.product.availableStock}
                                className="w-6 h-6 flex items-center justify-center rounded text-[#14284B] hover:bg-white active:scale-90 transition-all cursor-pointer disabled:opacity-40"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="font-bold text-[#111A2E] font-mono tabular-nums w-12 text-right">
                              ₹{item.product.price * item.quantity}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Price Breakdown */}
                    <div className="pt-2.5 border-t border-[#EEF0F4] text-xs space-y-1.5 text-[#475467]">
                      <div className="flex justify-between">
                        <span>Items Subtotal</span>
                        <span className="font-mono tabular-nums">₹{subtotal}</span>
                      </div>
                      <div className="flex justify-between items-center text-[#36322D]">
                        <span>Delivery Partner Fee · Flat ₹20</span>
                        <span className="font-mono tabular-nums font-semibold text-[#111A2E]">
                          ₹20
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-[#111A2E] pt-2 text-sm border-t border-dashed border-[#D8D1C4]">
                        <span>Total Payable</span>
                        <span className="font-mono tabular-nums text-[#14284B]">
                          ₹{totalAmount}
                        </span>
                      </div>
                    </div>

                    {/* Proceed Button for this Supplier Batch */}
                    <button
                      type="button"
                      onClick={() => onProceedToPayment(supplierId)}
                      className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-[#F6F7F9] bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Pay ₹{totalAmount} Securely (Prepaid)</span>
                      <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Terms */}
          {cartItems.length > 0 && (
            <div className="p-3.5 bg-white border-t border-[#E4E7EC] text-center text-[11px] text-[#667085]">
              <p>Prepaid Checkout · 100% Refund Guarantee if store cancels</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
