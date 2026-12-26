import React, { useState } from "react";
import {
  Truck,
  MapPin,
  Navigation,
  Phone,
  CheckCircle2,
  KeyRound,
  DollarSign,
  Power,
  ShieldCheck,
  Store,
  Package,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import type { DeliveryPartner, Order, OrderPickupStop, RiderEarning } from "../types/marketplace";
import { getEffectiveRiderStatus } from "../lib/riderVerification";

interface RiderResubmitPayload {
  riderId: string;
  fullName?: string;
  phone?: string;
  vehicleType?: DeliveryPartner["vehicleType"];
  vehicleNumber: string;
  drivingLicense: string;
  aadhaarNumber: string;
}

interface RiderPortalProps {
  rider: DeliveryPartner;
  activeOrder: Order | null;
  earnings: RiderEarning[];
  pendingBalance: number;
  totalDeliveries: number;
  onToggleStatus: (isOnline: boolean) => void | Promise<void>;
  onOrderAction: (orderId: string, action: string, otpInput?: string, stopId?: string) => void;
  onResubmitDetails?: (
    payload: RiderResubmitPayload
  ) => Promise<{ success: boolean; error?: string; rider?: DeliveryPartner }>;
}

export const RiderPortal: React.FC<RiderPortalProps> = ({
  rider,
  activeOrder,
  earnings,
  pendingBalance,
  totalDeliveries,
  onToggleStatus,
  onOrderAction,
  onResubmitDetails,
}) => {
  const [activeTab, setActiveTab] = useState<"job" | "earnings">("job");
  const [otpInput, setOtpInput] = useState("");
  const [otpError, setOtpError] = useState("");
  const [resubmitOpen, setResubmitOpen] = useState(false);
  const [resubmitVehicleType, setResubmitVehicleType] = useState<DeliveryPartner["vehicleType"]>(
    rider.vehicleType
  );
  const [resubmitVehicleNumber, setResubmitVehicleNumber] = useState(rider.vehicleNumber);
  const [resubmitDl, setResubmitDl] = useState(rider.drivingLicense);
  const [resubmitAadhaar, setResubmitAadhaar] = useState(rider.aadhaarNumber);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [resubmitSuccess, setResubmitSuccess] = useState<string | null>(null);
  const [resubmitLoading, setResubmitLoading] = useState(false);

  const verificationStatus = getEffectiveRiderStatus(rider);
  const isApproved = verificationStatus === "approved" && rider.isVerified;

  const handleOpenResubmit = () => {
    setResubmitVehicleType(rider.vehicleType);
    setResubmitVehicleNumber(rider.vehicleNumber);
    setResubmitDl(rider.drivingLicense);
    setResubmitAadhaar(rider.aadhaarNumber);
    setResubmitError(null);
    setResubmitSuccess(null);
    setResubmitOpen(true);
  };

  const handleResubmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onResubmitDetails) return;
    setResubmitError(null);
    setResubmitSuccess(null);
    setResubmitLoading(true);
    try {
      const res = await onResubmitDetails({
        riderId: rider.id,
        fullName: rider.fullName,
        phone: rider.phone,
        vehicleType: resubmitVehicleType,
        vehicleNumber: resubmitVehicleNumber,
        drivingLicense: resubmitDl,
        aadhaarNumber: resubmitAadhaar,
      });
      if (res.success) {
        setResubmitSuccess("Details resubmitted! Omnibazaar will review them shortly.");
        setResubmitOpen(false);
      } else {
        setResubmitError(res.error || "Could not resubmit details. Please check the formats.");
      }
    } catch {
      setResubmitError("Network error while resubmitting details.");
    } finally {
      setResubmitLoading(false);
    }
  };

  const handleDeliverWithOtp = () => {
    if (!activeOrder) return;
    if (otpInput.trim().length !== 4) {
      setOtpError("Please enter the complete 4-digit customer PIN.");
      return;
    }
    setOtpError("");
    onOrderAction(activeOrder.id, "deliver", otpInput.trim());
    setOtpInput("");
  };

  // Build pickup stops list (supports both single-store legacy orders and multi-store orders)
  const pickupStops: OrderPickupStop[] = activeOrder
    ? activeOrder.pickupStops && activeOrder.pickupStops.length > 0
      ? activeOrder.pickupStops
      : [
          {
            id: `stop-${activeOrder.supplierId}`,
            supplierId: activeOrder.supplierId,
            supplierName: activeOrder.supplierName,
            supplierPhone: activeOrder.supplierPhone,
            supplierAddress: activeOrder.supplierAddress,
            supplierLat: activeOrder.supplierLat,
            supplierLng: activeOrder.supplierLng,
            isPrimary: true,
            items: (activeOrder.items || []).map((i) => ({
              productId: i.productId,
              productName: i.productName,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              totalPrice: i.totalPrice,
              unit: i.unit,
            })),
            subtotal: activeOrder.subtotal,
            status:
              ["Picked Up", "Out for Delivery", "Delivered"].includes(activeOrder.status)
                ? "picked_up"
                : "pending",
          },
        ]
    : [];

  const isMultiStore = pickupStops.length > 1;
  const collectedStopsCount = pickupStops.filter((s) => s.status === "picked_up").length;
  const allStopsCollected = pickupStops.length > 0 && collectedStopsCount === pickupStops.length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6 animate-fade-up">
      {/* Rider Status Card */}
      <div className="p-5 rounded-2xl bg-white border border-[#E7E0D3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#FAF7F2] border border-[#E7E0D3] text-[#0B3B2E] flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-serif text-xl font-semibold text-[#171513] leading-tight">
                {rider.fullName}
              </h1>
              <span className="text-[11px] bg-[#FAF7F2] text-[#0B3B2E] border border-[#E7E0D3] px-2 py-0.5 rounded font-mono font-medium">
                {rider.vehicleNumber}
              </span>
              {verificationStatus === "approved" && (
                <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 text-[#0B3B2E] border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Verified Partner</span>
                </span>
              )}
              {verificationStatus === "pending" && (
                <span className="inline-flex items-center gap-1 text-[11px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-semibold">
                  <Clock className="w-3 h-3" />
                  <span>Pending Review</span>
                </span>
              )}
              {verificationStatus === "rejected" && (
                <span className="inline-flex items-center gap-1 text-[11px] bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded font-semibold">
                  <XCircle className="w-3 h-3" />
                  <span>Action Required</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A7369] mt-0.5 flex items-center gap-1.5 flex-wrap">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0B3B2E]" />
              <span className="capitalize">{rider.vehicleType.replace("_", " ")}</span>
              <span aria-hidden="true">·</span>
              <span>{rider.phone}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{rider.aadhaarNumber}</span>
            </p>
          </div>
        </div>

        {/* Online / Offline Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-[10px] text-[#7A7369] block font-medium uppercase tracking-wider">
              Duty Status
            </span>
            <span
              className={`text-xs font-semibold ${
                !isApproved
                  ? "text-amber-700"
                  : rider.isOnline
                  ? "text-[#0B3B2E]"
                  : "text-[#7A7369]"
              }`}
            >
              {!isApproved ? "Approval Required" : rider.isOnline ? "Online" : "Offline"}
            </span>
          </div>
          <button
            type="button"
            disabled={!isApproved}
            onClick={() => onToggleStatus(!rider.isOnline)}
            title={!isApproved ? "Omnibazaar must verify your details before you can go online." : undefined}
            className={`px-3.5 py-2.5 rounded-lg border flex items-center gap-2 text-xs font-semibold transition-all ${
              !isApproved
                ? "bg-[#F3EDE2] text-[#9B9388] border-[#E7E0D3] cursor-not-allowed opacity-75"
                : rider.isOnline
                ? "bg-[#0B3B2E] text-[#FAF7F2] border-[#0B3B2E] hover:bg-[#145241] active:scale-95 cursor-pointer"
                : "bg-[#F3EDE2] text-[#544F48] border-[#E7E0D3] hover:bg-[#E7E0D3] active:scale-95 cursor-pointer"
            }`}
          >
            <Power className={`w-3.5 h-3.5 ${isApproved ? "text-[#D4AF6A]" : "text-[#9B9388]"}`} />
            <span>{!isApproved ? "Locked" : rider.isOnline ? "Duty On" : "Duty Off"}</span>
          </button>
        </div>
      </div>

      {/* Verification Status Banners */}
      {verificationStatus === "pending" && (
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#D4AF6A] flex items-start gap-3 text-xs">
          <Clock className="w-5 h-5 text-[#B5893A] shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <h2 className="font-semibold text-[#171513]">
              Verification in Progress — Awaiting Omnibazaar Approval
            </h2>
            <p className="text-[#544F48] leading-relaxed">
              Our team is reviewing your Driving License (<span className="font-mono font-medium">{rider.drivingLicense}</span>), Vehicle RC (<span className="font-mono font-medium">{rider.vehicleNumber}</span>), and masked Aadhaar (<span className="font-mono font-medium">{rider.aadhaarNumber}</span>). Your Duty toggle will unlock automatically as soon as your profile is approved.
            </p>
            {rider.govVerification?.checks && rider.govVerification.checks.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {rider.govVerification.checks.map((gc) => (
                  <span
                    key={gc.key}
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      gc.status === "verified"
                        ? "bg-emerald-50 text-[#0B3B2E] border-emerald-200"
                        : gc.status === "failed"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-white text-[#544F48] border-[#E7E0D3]"
                    }`}
                  >
                    {gc.platform}:{" "}
                    {gc.status === "unconfigured"
                      ? "Awaiting check"
                      : gc.status === "skipped"
                      ? "Exempt"
                      : gc.status}
                  </span>
                ))}
              </div>
            )}
            {resubmitSuccess && (
              <p className="text-[#0B3B2E] font-semibold pt-1">{resubmitSuccess}</p>
            )}
          </div>
        </div>
      )}

      {verificationStatus === "rejected" && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-semibold text-rose-900">
                  Verification Rejected — Please Fix Your Details
                </h2>
                <p className="text-rose-800 leading-relaxed">
                  <strong>Reason from Omnibazaar:</strong>{" "}
                  {rider.verificationNotes || "Submitted documents could not be verified."}
                </p>
                {rider.govVerification?.checks && (
                  <div className="space-y-1 pt-1">
                    {rider.govVerification.checks
                      .filter((gc) => gc.status === "failed")
                      .map((gc) => (
                        <p key={gc.key} className="text-[11px] text-rose-800">
                          <strong>{gc.platform}:</strong> {gc.detail}
                        </p>
                      ))}
                  </div>
                )}
              </div>
            </div>
            {onResubmitDetails && !resubmitOpen && (
              <button
                type="button"
                onClick={handleOpenResubmit}
                className="px-3.5 py-2 rounded-lg bg-[#0B3B2E] hover:bg-[#145241] text-[#FAF7F2] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#D4AF6A]" />
                <span>Fix &amp; Resubmit Details</span>
              </button>
            )}
          </div>

          {onResubmitDetails && resubmitOpen && (
            <form
              onSubmit={handleResubmitSubmit}
              className="p-4 rounded-xl bg-white border border-rose-200 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#171513] mb-1">Vehicle Type</label>
                  <select
                    value={resubmitVehicleType}
                    onChange={(e) =>
                      setResubmitVehicleType(e.target.value as DeliveryPartner["vehicleType"])
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E0D3] bg-white"
                  >
                    <option value="ev_scooter">EV Scooter</option>
                    <option value="bike">Motorbike</option>
                    <option value="bicycle">Electric Bicycle</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#171513] mb-1">
                    Vehicle RC Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={resubmitVehicleNumber}
                    onChange={(e) => setResubmitVehicleNumber(e.target.value)}
                    placeholder="TS 09 EQ 9988"
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E0D3] font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#171513] mb-1">
                    Driving License *
                  </label>
                  <input
                    type="text"
                    required
                    value={resubmitDl}
                    onChange={(e) => setResubmitDl(e.target.value)}
                    placeholder="TS-0920230012345"
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E0D3] font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#171513] mb-1">
                    Aadhaar (Last 4 Digits / Masked) *
                  </label>
                  <input
                    type="text"
                    required
                    value={resubmitAadhaar}
                    onChange={(e) => setResubmitAadhaar(e.target.value)}
                    placeholder="XXXX-XXXX-4412"
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E0D3] font-mono"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#7A7369]">
                For your privacy, only the last 4 digits of Aadhaar are saved (masked automatically as XXXX-XXXX-1234).
              </p>
              {resubmitError && (
                <p className="text-[11px] text-rose-700 font-medium">{resubmitError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResubmitOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E7E0D3] bg-white text-[#544F48] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resubmitLoading}
                  className="px-4 py-2 rounded-lg bg-[#0B3B2E] hover:bg-[#145241] disabled:opacity-60 text-[#FAF7F2] font-semibold cursor-pointer"
                >
                  {resubmitLoading ? "Submitting..." : "Resubmit for Review"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#E7E0D3] gap-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("job")}
          className={`py-2.5 px-4 border-b-2 cursor-pointer transition-colors flex items-center gap-2 ${
            activeTab === "job"
              ? "border-[#B5893A] text-[#0B3B2E]"
              : "border-transparent text-[#7A7369] hover:text-[#171513]"
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Active Delivery</span>
          {activeOrder && (
            <span className="bg-[#0B3B2E] text-[#D4AF6A] px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums">
              {isMultiStore ? `${pickupStops.length} Stops` : "1"}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("earnings")}
          className={`py-2.5 px-4 border-b-2 cursor-pointer transition-colors flex items-center gap-2 ${
            activeTab === "earnings"
              ? "border-[#B5893A] text-[#0B3B2E]"
              : "border-transparent text-[#7A7369] hover:text-[#171513]"
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" />
          <span>Earnings (₹{pendingBalance})</span>
        </button>
      </div>

      {/* TAB 1: ACTIVE DELIVERY */}
      {activeTab === "job" && (
        <div className="space-y-4">
          {!isApproved ? (
            <div className="p-10 text-center bg-white rounded-2xl border border-[#E7E0D3] space-y-2">
              {verificationStatus === "rejected" ? (
                <XCircle className="w-9 h-9 text-rose-500 mx-auto" />
              ) : (
                <Clock className="w-9 h-9 text-[#B5893A] mx-auto" />
              )}
              <h3 className="font-serif text-lg font-semibold text-[#171513]">
                {verificationStatus === "rejected"
                  ? "Verification Action Required"
                  : "Waiting for Omnibazaar Approval"}
              </h3>
              <p className="text-xs text-[#7A7369] max-w-sm mx-auto">
                {verificationStatus === "rejected"
                  ? "Update and resubmit your vehicle, DL, and Aadhaar details in the banner above so Omnibazaar can re-verify your profile."
                  : "Once Omnibazaar approves your submitted details, your Duty toggle will unlock and you can start receiving deliveries."}
              </p>
            </div>
          ) : !rider.isOnline ? (
            <div className="p-10 text-center bg-white rounded-2xl border border-[#E7E0D3] space-y-2">
              <Power className="w-9 h-9 text-[#C8C0B4] mx-auto" />
              <h3 className="font-serif text-lg font-semibold text-[#171513]">You are currently Offline</h3>
              <p className="text-xs text-[#7A7369] max-w-xs mx-auto">
                Switch Duty On above to receive neighborhood deliveries and collect parcels.
              </p>
            </div>
          ) : !activeOrder ? (
            <div className="p-10 text-center bg-white rounded-2xl border border-[#E7E0D3] space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#FAF7F2] border border-[#E7E0D3] text-[#0B3B2E] flex items-center justify-center mx-auto">
                <Navigation className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-[#171513]">Ready for Next Delivery</h3>
              <p className="text-xs text-[#7A7369] max-w-xs mx-auto">
                Standing by. Accepted orders from partner stores will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="p-5 rounded-2xl border border-[#0B3B2E]/30 bg-white space-y-5 animate-fade-up">
              {/* Order Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[#EFEAE0]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#171513] font-mono">
                      Order #{activeOrder.orderNumber}
                    </span>
                    <span aria-hidden="true" className="text-[#C8C0B4]">·</span>
                    <span className="text-xs font-semibold text-[#0B3B2E]">
                      {activeOrder.status}
                    </span>
                    {isMultiStore && (
                      <>
                        <span aria-hidden="true" className="text-[#C8C0B4]">·</span>
                        <span className="text-xs font-semibold text-[#B5893A]">
                          Multi-Store Pickup ({collectedStopsCount}/{pickupStops.length})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#7A7369] mt-0.5">
                    Prepaid Order · Partner Payout: <strong className="text-[#0B3B2E]">₹10 on OTP Drop</strong>
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <span className="text-xs font-mono font-bold text-[#171513] tabular-nums block">
                    Est. {activeOrder.estimatedDeliveryMins} mins
                  </span>
                  <span className="text-[11px] text-[#7A7369] font-mono tabular-nums">
                    {activeOrder.distanceKm} km trip
                  </span>
                </div>
              </div>

              {/* Multi-Store Pickup Progress Strip */}
              {isMultiStore && (
                <div className="space-y-2 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D3]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#171513]">
                      Multi-Store Collection Progress
                    </span>
                    <span className="font-mono font-bold text-[#0B3B2E] tabular-nums">
                      {collectedStopsCount} / {pickupStops.length} Stores Collected
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFEAE0] overflow-hidden">
                    <div
                      className="h-full bg-[#0B3B2E] rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round((collectedStopsCount / Math.max(1, pickupStops.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#7A7369]">
                    Primary store lacked 1 or more items — collect parcels from every stop below before heading to the customer.
                  </p>
                </div>
              )}

              {/* Store Pickup Stops */}
              <div className="space-y-3">
                {pickupStops.map((stop, idx) => {
                  const isCollected = stop.status === "picked_up";
                  return (
                    <div
                      key={stop.id}
                      className={`p-4 rounded-xl border transition-colors text-xs space-y-3 ${
                        isCollected
                          ? "bg-[#FAF7F2]/60 border-[#0B3B2E]/30"
                          : "bg-[#FAF7F2] border-[#E7E0D3]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`p-1.5 rounded-lg mt-0.5 shrink-0 ${
                              isCollected
                                ? "bg-[#0B3B2E] text-[#FAF7F2]"
                                : "bg-white border border-[#E7E0D3] text-[#0B3B2E]"
                            }`}
                          >
                            {isCollected ? (
                              <CheckCircle2 className="w-4 h-4 text-[#D4AF6A]" />
                            ) : (
                              <Store className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#0B3B2E] block">
                              Stop {idx + 1} {stop.isPrimary ? "· Primary Store" : "· Additional Store Pickup"}
                              {isCollected ? " · Collected" : ""}
                            </span>
                            <strong className="text-[#171513] text-sm block mt-0.5 truncate">
                              {stop.supplierName}
                            </strong>
                            <p className="text-[#7A7369] text-[11px] mt-0.5">
                              {stop.supplierAddress}
                            </p>
                          </div>
                        </div>

                        <a
                          href={`tel:${stop.supplierPhone}`}
                          className="px-2.5 py-2 rounded-lg bg-white border border-[#E7E0D3] text-[#171513] hover:bg-[#EFEAE0] font-semibold flex items-center gap-1 shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#0B3B2E]" />
                          <span className="hidden sm:inline">Call</span>
                        </a>
                      </div>

                      {/* Parcel Items to Collect at This Stop */}
                      {stop.items.length > 0 && (
                        <div className="pl-9 space-y-1">
                          {stop.items.map((item) => (
                            <div
                              key={item.productId}
                              className="flex items-center justify-between gap-2 text-[11px] text-[#544F48]"
                            >
                              <span className="flex items-center gap-1.5 min-w-0 truncate">
                                <Package className="w-3 h-3 text-[#B5893A] shrink-0" />
                                <span className="truncate">
                                  {item.quantity}× {item.productName} ({item.unit})
                                </span>
                              </span>
                              <span className="font-mono tabular-nums text-[#7A7369] shrink-0">
                                ₹{item.totalPrice}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Collect Button per Stop */}
                      {!isCollected &&
                        ["Rider Assigned", "Packed", "Supplier Accepted", "Preparing"].includes(
                          activeOrder.status
                        ) && (
                          <div className="pl-9 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                isMultiStore
                                  ? onOrderAction(activeOrder.id, "pickup_stop", undefined, stop.id)
                                  : onOrderAction(activeOrder.id, "pickup")
                              }
                              className="w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-semibold text-[#FAF7F2] bg-[#0B3B2E] hover:bg-[#145241] active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF6A]" />
                              <span>
                                {isMultiStore
                                  ? `Collect Parcel from ${stop.supplierName}`
                                  : "Confirm Pickup at Store"}
                              </span>
                            </button>
                          </div>
                        )}
                    </div>
                  );
                })}

                {/* Customer Drop Destination */}
                <div className="p-4 rounded-xl bg-white border border-[#E7E0D3] flex items-start justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D3] text-[#B5893A] mt-0.5 shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#7A7369] block">
                        Final Stop · Deliver All Parcels to Customer
                      </span>
                      <strong className="text-[#171513] text-sm block mt-0.5">
                        {activeOrder.customerName} ({activeOrder.deliveryAddress.label})
                      </strong>
                      <p className="text-[#7A7369] text-[11px] mt-0.5">
                        {activeOrder.deliveryAddress.addressLine1}, {activeOrder.deliveryAddress.city}
                      </p>
                    </div>
                  </div>

                  <a
                    href={`tel:${activeOrder.customerPhone}`}
                    className="px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#E7E0D3] text-[#171513] hover:bg-[#EFEAE0] font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#0B3B2E]" />
                    <span className="hidden sm:inline">Call</span>
                  </a>
                </div>
              </div>

              {/* Overall Status Action Controls */}
              <div className="pt-3 border-t border-[#EFEAE0] space-y-3">
                {!allStopsCollected &&
                  ["Rider Assigned", "Packed", "Supplier Accepted", "Preparing"].includes(
                    activeOrder.status
                  ) &&
                  isMultiStore && (
                    <button
                      type="button"
                      onClick={() => onOrderAction(activeOrder.id, "pickup")}
                      className="w-full py-2.5 rounded-lg text-xs font-semibold text-[#0B3B2E] bg-[#FAF7F2] hover:bg-[#EFEAE0] border border-[#0B3B2E]/25 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm All {pickupStops.length} Store Parcels Collected</span>
                    </button>
                  )}

                {allStopsCollected && activeOrder.status === "Picked Up" && (
                  <button
                    type="button"
                    onClick={() => onOrderAction(activeOrder.id, "out_for_delivery")}
                    className="w-full py-3 rounded-lg text-xs font-semibold text-[#FAF7F2] bg-[#0B3B2E] hover:bg-[#145241] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Navigation className="w-4 h-4 text-[#D4AF6A]" />
                    <span>Start Delivery to Customer (Out for Delivery)</span>
                  </button>
                )}

                {activeOrder.status === "Out for Delivery" && (
                  <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#B5893A]/60 space-y-3">
                    <div className="flex items-center gap-2 text-[#171513] font-semibold text-xs">
                      <KeyRound className="w-4 h-4 text-[#B5893A]" />
                      <span>Verify Customer 4-Digit Delivery PIN</span>
                    </div>

                    <p className="text-[11px] text-[#544F48]">
                      Hand over {isMultiStore ? `all ${pickupStops.length} store parcels` : "the parcel"} and enter the customer&apos;s 4-digit PIN to complete delivery and credit ₹10.
                    </p>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={4}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="4-Digit PIN"
                        className="flex-1 px-3 py-2 text-center text-sm font-mono font-bold tracking-widest rounded-lg border border-[#E7E0D3] bg-white focus:outline-none focus:border-[#0B3B2E]"
                      />
                      <button
                        type="button"
                        onClick={handleDeliverWithOtp}
                        className="px-5 py-2 rounded-lg text-xs font-semibold text-[#FAF7F2] bg-[#0B3B2E] hover:bg-[#145241] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#D4AF6A]" />
                        <span>Complete Drop</span>
                      </button>
                    </div>

                    {otpError && (
                      <p className="text-[11px] text-rose-700 font-medium">{otpError}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EARNINGS & PAYOUTS */}
      {activeTab === "earnings" && (
        <div className="space-y-4 animate-fade-up">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-white border border-[#E7E0D3]">
              <span className="text-xs text-[#7A7369] block font-medium">Completed Drops</span>
              <span className="text-2xl font-bold text-[#171513] font-mono tabular-nums block mt-1">
                {totalDeliveries}
              </span>
              <p className="text-[11px] text-[#7A7369] mt-1">Total orders delivered</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B3B2E] text-[#FAF7F2] border border-[#0B3B2E]">
              <span className="text-xs text-[#E8CF96] block font-medium">Earned Balance</span>
              <span className="text-2xl font-bold font-mono tabular-nums block mt-1">
                ₹{pendingBalance}
              </span>
              <p className="text-[11px] text-[#E5DFD3] mt-1">₹10 per completed delivery</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E7E0D3]">
              <span className="text-xs text-[#7A7369] block font-medium">Next Bank Transfer</span>
              <span className="text-base font-semibold text-[#171513] block mt-1.5">
                Weekly Every Monday
              </span>
              <p className="text-[11px] text-[#7A7369] mt-1">Direct NEFT / UPI payout</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E7E0D3] overflow-hidden">
            <div className="p-4 border-b border-[#EFEAE0] flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#171513] uppercase tracking-wider">
                Delivery Credits ({earnings.length})
              </h3>
              <span className="text-[11px] text-[#7A7369]">₹10 / completed order</span>
            </div>

            {earnings.length === 0 ? (
              <div className="p-8 text-center text-[#7A7369] text-xs">
                Complete deliveries to see your ₹10 credits here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#EFEAE0] text-[#7A7369] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-3">Order #</th>
                      <th className="p-3">Date &amp; Time</th>
                      <th className="p-3">Payout</th>
                      <th className="p-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {earnings.map((earn) => (
                      <tr key={earn.id} className="hover:bg-[#FAF7F2]/60">
                        <td className="p-3 font-mono font-bold text-[#171513]">
                          #{earn.orderNumber}
                        </td>
                        <td className="p-3 text-[#7A7369] font-mono text-[11px]">
                          {new Date(earn.createdAt).toLocaleDateString()} ·{" "}
                          {new Date(earn.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#0B3B2E] tabular-nums">
                          +₹{earn.amount}
                        </td>
                        <td className="p-3 text-right capitalize font-medium text-[#0B3B2E]">
                          {earn.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
