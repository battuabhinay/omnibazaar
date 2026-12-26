import React from "react";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Truck,
  Phone,
  ShieldCheck,
  X,
  AlertCircle,
  Store,
  KeyRound,
  RotateCcw,
} from "lucide-react";
import type { Order, OrderStatus } from "../types/marketplace";

interface OrderTrackingModalProps {
  order: Order | null;
  onClose: () => void;
  onCancelRequest?: (orderId: string) => void;
}

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({
  order,
  onClose,
  onCancelRequest,
}) => {
  if (!order) return null;

  const STAGES: OrderStatus[] = [
    "Payment Successful",
    "Awaiting Supplier Acceptance",
    "Supplier Accepted",
    "Preparing",
    "Packed",
    "Rider Assigned",
    "Picked Up",
    "Out for Delivery",
    "Delivered",
  ];

  const currentStageIndex = STAGES.indexOf(order.status);
  const isCancelled = order.status === "Cancelled" || order.status === "Supplier Rejected";
  const isDelivered = order.status === "Delivered";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-emerald-950 text-white">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight">Order #{order.orderNumber}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                isDelivered
                  ? "bg-emerald-500/20 text-emerald-300"
                  : isCancelled
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-amber-500/20 text-amber-300 animate-pulse"
              }`}>
                {order.status}
              </span>
            </div>
            <p className="text-[11px] text-emerald-300/80 mt-0.5">
              {order.supplierName} · {order.distanceKm} km · Est. {order.estimatedDeliveryMins} mins
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Active 4-Digit Delivery PIN Card */}
          {!isDelivered && !isCancelled && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-200/60 text-amber-900">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-amber-950 block">
                    Secure Delivery PIN
                  </span>
                  <p className="text-[11px] text-amber-800">
                    Share this 4-digit code with the rider at your doorstep
                  </p>
                </div>
              </div>
              <div className="px-3.5 py-1.5 rounded-lg bg-amber-900 text-white font-mono text-base font-extrabold tracking-widest shadow-xs">
                {order.deliveryOtp}
              </div>
            </div>
          )}

          {/* Live Radar / Real-Time Route Map Container */}
          <div className="relative h-48 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden text-white shadow-inner">
            {/* Dark Mode Map Grid with Radar Rings */}
            <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:18px_18px]" />

            {/* Live Radar Ping Pulse */}
            {!isDelivered && !isCancelled && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-40 h-40 rounded-full border border-emerald-500/30 animate-ping opacity-40" />
              </div>
            )}

            {/* Connecting Delivery Road / Highway Line */}
            <div className="absolute top-12 left-16 right-16 h-1 bg-slate-800 rounded-full z-0 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-700"
                style={{
                  width: `${
                    order.status === "Delivered"
                      ? 100
                      : order.status === "Out for Delivery"
                      ? 75
                      : order.status === "Picked Up"
                      ? 45
                      : order.status === "Rider Assigned" || order.status === "Packed"
                      ? 20
                      : 8
                  }%`,
                }}
              />
            </div>

            {/* Store Waypoint (Left) */}
            <div className="absolute top-6 left-6 flex flex-col items-center text-center z-10">
              <div className="w-11 h-11 rounded-full bg-emerald-700 border-2 border-emerald-400 text-white flex items-center justify-center shadow-md">
                <Store className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-200 mt-1.5 max-w-[90px] truncate block">
                {order.supplierName}
              </span>
              <span className="text-[9px] text-emerald-400 font-mono">Store Pickup</span>
            </div>

            {/* Dynamic Moving Rider Position along route */}
            {!isCancelled && (
              <div
                className="absolute top-4 -translate-x-1/2 flex flex-col items-center text-center transition-all duration-700 z-20"
                style={{
                  left: `${
                    order.status === "Delivered"
                      ? 84
                      : order.status === "Out for Delivery"
                      ? 65
                      : order.status === "Picked Up"
                      ? 44
                      : order.status === "Rider Assigned" || order.status === "Packed"
                      ? 26
                      : 15
                  }%`,
                }}
              >
                <div className="w-12 h-12 rounded-full bg-sky-600 border-2 border-white text-white flex items-center justify-center shadow-xl animate-pulse">
                  <Truck className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-bold text-sky-300 mt-1 whitespace-nowrap bg-slate-900/80 px-2 py-0.5 rounded shadow-xs">
                  {order.deliveryPartnerName || "Dispatching"}
                </span>
                <span className="text-[9px] text-slate-400 font-mono">
                  {order.status === "Delivered" ? "Delivered" : `${order.distanceKm} km · In Transit`}
                </span>
              </div>
            )}

            {/* Customer Destination Waypoint (Right) */}
            <div className="absolute top-6 right-6 flex flex-col items-center text-center z-10">
              <div className="w-11 h-11 rounded-full bg-slate-800 border-2 border-slate-400 text-white flex items-center justify-center shadow-md">
                <MapPin className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-200 mt-1.5 max-w-[90px] truncate block">
                {order.deliveryAddress.label}
              </span>
              <span className="text-[9px] text-slate-400 font-mono">Customer</span>
            </div>

            {/* Live GPS Telemetry Strip */}
            <div className="absolute bottom-2 left-4 right-4 flex items-center justify-between text-[10px] font-mono text-emerald-400 bg-slate-950/70 px-3 py-1 rounded-md border border-slate-800">
              <span>LIVE TELEMETRY: {order.distanceKm} KM HYPERLOCAL RADIUS</span>
              <span>EST. ARRIVAL: {order.estimatedDeliveryMins} MINS</span>
            </div>
          </div>

          {/* Rider Details Card */}
          {order.deliveryPartnerName && !isCancelled && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sky-100 text-sky-800 font-bold flex items-center justify-center text-sm">
                  {order.deliveryPartnerName[0]}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900">{order.deliveryPartnerName}</span>
                    <span className="text-[10px] text-sky-700 bg-sky-100 px-1.5 rounded font-medium">
                      Verified Rider
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {order.deliveryPartnerVehicle}
                  </p>
                </div>
              </div>

              {order.deliveryPartnerPhone && (
                <a
                  href={`tel:${order.deliveryPartnerPhone}`}
                  className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors flex items-center gap-1 font-semibold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Rider</span>
                </a>
              )}
            </div>
          )}

          {/* Multi-Store Pickup Route (shown when primary store lacked items) */}
          {order.pickupStops && order.pickupStops.length > 1 && !isCancelled && (
            <div className="p-4 rounded-xl border border-[#E7E0D3] bg-[#FAF7F2] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#171513]">
                  Multi-Store Pickup Route ({order.pickupStops.length} Stops)
                </span>
                <span className="font-mono font-semibold text-[#0B3B2E] tabular-nums">
                  {order.pickupStops.filter((s) => s.status === "picked_up").length}/
                  {order.pickupStops.length} Collected
                </span>
              </div>
              <div className="space-y-2">
                {order.pickupStops.map((stop, idx) => (
                  <div
                    key={stop.id}
                    className="p-2.5 rounded-lg bg-white border border-[#EFEAE0] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#171513] block truncate">
                        Stop {idx + 1}: {stop.supplierName}{" "}
                        <span className="text-[10px] font-normal text-[#7A7369]">
                          ({stop.isPrimary ? "Primary" : "Additional"})
                        </span>
                      </span>
                      <span className="text-[11px] text-[#7A7369] block truncate">
                        {stop.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold shrink-0 ${
                        stop.status === "picked_up" ? "text-[#0B3B2E]" : "text-[#B5893A]"
                      }`}
                    >
                      {stop.status === "picked_up" ? "Collected" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9-Stage Progress Timeline */}
          <div>
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              Order Fulfillment Lifecycle
            </h4>

            {isCancelled ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>Order Cancelled & 100% Refunded</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Full amount of ₹{order.totalAmount} (including ₹20 delivery fee) returned to your original payment method.
                </p>
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {STAGES.map((stage, idx) => {
                  const isDone = currentStageIndex >= idx;
                  const isCurrent = currentStageIndex === idx;

                  return (
                    <div key={stage} className="relative flex items-start gap-3">
                      <div
                        className={`absolute -left-6 mt-0.5 w-4 h-4 rounded-full border-2 transition-colors flex items-center justify-center ${
                          isDone
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {isDone && <CheckCircle2 className="w-3 h-3 stroke-3" />}
                      </div>
                      <div className="text-xs">
                        <span
                          className={`font-semibold block ${
                            isCurrent
                              ? "text-emerald-800 font-bold"
                              : isDone
                              ? "text-slate-800"
                              : "text-slate-400"
                          }`}
                        >
                          {stage}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] text-emerald-700 block mt-0.5">
                            In progress · ETA ~{order.estimatedDeliveryMins} mins
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Timeline Event Notes */}
          <div className="pt-2 border-t border-slate-100">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Event Log & Audit Trail
            </h4>
            <div className="space-y-1.5 text-[11px] font-mono text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {order.timeline.map((entry, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-slate-400 shrink-0">
                    {new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span>{entry.note || entry.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
