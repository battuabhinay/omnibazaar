import React, { useEffect, useState } from "react";
import { MapPin, Navigation, Loader2, X, ArrowRight, Home as HomeIcon, Building } from "lucide-react";
import type { CustomerAddress, User } from "../types/marketplace";

interface CheckoutAddressModalProps {
  isOpen: boolean;
  currentAddress: CustomerAddress;
  currentUser: User | null;
  totalAmount: number;
  onClose: () => void;
  onConfirmAddress: (address: CustomerAddress) => void;
}

export const CheckoutAddressModal: React.FC<CheckoutAddressModalProps> = ({
  isOpen,
  currentAddress,
  currentUser,
  totalAmount,
  onClose,
  onConfirmAddress,
}) => {
  const [label, setLabel] = useState<"Home" | "Work" | "Other">(currentAddress.label || "Home");
  const [recipientName, setRecipientName] = useState(
    currentUser?.fullName || currentAddress.recipientName || ""
  );
  const [phone, setPhone] = useState(currentUser?.phone || currentAddress.phone || "");
  const [addressLine1, setAddressLine1] = useState(currentAddress.addressLine1 || "");
  const [landmark, setLandmark] = useState(currentAddress.landmark || "");
  const [city, setCity] = useState(currentAddress.city || "Hyderabad");
  const [state, setState] = useState(currentAddress.state || "Telangana");
  const [pinCode, setPinCode] = useState(currentAddress.pinCode || "500081");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: currentAddress.lat || 17.4475,
    lng: currentAddress.lng || 78.3912,
  });
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLabel(currentAddress.label || "Home");
    setRecipientName(currentUser?.fullName || currentAddress.recipientName || "");
    setPhone(currentUser?.phone || currentAddress.phone || "");
    setAddressLine1(currentAddress.addressLine1 || "");
    setLandmark(currentAddress.landmark || "");
    setCity(currentAddress.city || "Hyderabad");
    setState(currentAddress.state || "Telangana");
    setPinCode(currentAddress.pinCode || "500081");
    setCoords({ lat: currentAddress.lat || 17.4475, lng: currentAddress.lng || 78.3912 });
    setError(null);
  }, [isOpen, currentAddress, currentUser]);

  if (!isOpen) return null;

  const handleUseCurrentLocation = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError("Location services are not supported in this browser. Please enter your address below.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let nextLine1 = `Current Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        let nextLandmark = "";
        let nextCity = city || "Hyderabad";
        let nextState = state || "Telangana";
        let nextPin = pinCode || "500081";

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { headers: { Accept: "application/json" } }
          );
          if (res.ok) {
            const data = await res.json();
            const a = data?.address || {};
            const parts = [
              a.house_number,
              a.building || a.amenity,
              a.road,
              a.suburb || a.neighbourhood || a.residential,
            ].filter(Boolean);
            if (parts.length > 0) nextLine1 = parts.join(", ");
            else if (data?.display_name) {
              nextLine1 = String(data.display_name).split(",").slice(0, 3).join(", ").trim();
            }
            nextCity = a.city || a.town || a.village || a.county || nextCity;
            nextState = a.state || nextState;
            nextPin = a.postcode || nextPin;
            nextLandmark = a.neighbourhood || a.suburb || "";
          }
        } catch {
          // Keep GPS coordinates if reverse geocoding fails
        }

        setLocating(false);
        setCoords({ lat, lng });
        setAddressLine1(nextLine1);
        setLandmark(nextLandmark);
        setCity(nextCity);
        setState(nextState);
        setPinCode(nextPin);

        // Immediately allow continuing with the detected current location
        onConfirmAddress({
          ...currentAddress,
          id: `gps-${Date.now()}`,
          userId: currentUser?.id || currentAddress.userId || "usr-cust-1",
          label: "Other",
          recipientName: recipientName.trim() || currentUser?.fullName || "Customer",
          phone: phone.trim() || currentUser?.phone || "",
          addressLine1: nextLine1,
          landmark: nextLandmark,
          city: nextCity,
          state: nextState,
          pinCode: nextPin,
          lat,
          lng,
          isDefault: true,
        });
      },
      () => {
        setLocating(false);
        setError("Could not detect your current location. Please allow location permission or fill in your address below.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!addressLine1.trim() || !city.trim() || !pinCode.trim()) {
      setError("Please enter your street address, city, and PIN code.");
      return;
    }
    onConfirmAddress({
      ...currentAddress,
      id: currentAddress.id || `addr-${Date.now()}`,
      userId: currentUser?.id || currentAddress.userId || "usr-cust-1",
      label,
      recipientName: recipientName.trim() || currentUser?.fullName || "Customer",
      phone: phone.trim() || currentUser?.phone || "",
      addressLine1: addressLine1.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: state.trim() || "Telangana",
      pinCode: pinCode.trim(),
      lat: coords.lat,
      lng: coords.lng,
      isDefault: true,
    });
  };

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl border border-[#D0D5DD] bg-white text-[#111A2E] text-xs focus:outline-none focus:border-[#14284B] focus:ring-2 focus:ring-[#14284B]/10";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1713]/70 backdrop-blur-xs animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Delivery Address"
    >
      <div className="bg-[#F6F7F9] rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-[#E4E7EC] max-h-[92vh] flex flex-col animate-modal-in">
        {/* Header */}
        <div className="px-6 py-4 bg-[#14284B] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#FF8A3D]">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Confirm Delivery Address</h2>
              <p className="text-[11px] text-[#CBD2DE]">Enter address details or use your current location</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address dialog"
            className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Continue with Current Location Button */}
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="w-full py-3 px-4 rounded-xl bg-[#D4560F] hover:bg-[#b8460a] active:scale-[0.99] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shadow-xs"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
            <span>
              {locating ? "Detecting Current Location..." : "Continue with Current Location (GPS)"}
            </span>
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-[#DDE1E8]" />
            <span className="flex-shrink mx-3 text-[10px] font-semibold uppercase tracking-widest text-[#667085]">
              Or enter address details
            </span>
            <div className="flex-grow border-t border-[#DDE1E8]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Label selector */}
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: "Home", icon: HomeIcon },
                { id: "Work", icon: Building },
                { id: "Other", icon: MapPin },
              ] as const).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLabel(id)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    label === id
                      ? "bg-[#14284B] text-white border-[#14284B]"
                      : "bg-white text-[#475467] border-[#D0D5DD] hover:border-[#14284B]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{id}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                  Recipient Name
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Full name"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                Flat / House No., Street & Area *
              </label>
              <input
                type="text"
                required
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="e.g. Flat 402, Sai Balaji Residency, Madhapur"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near metro station"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475467] mb-1">
                    PIN *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.99] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer mt-2"
            >
              <span>Save Address & Continue to Payment · ₹{totalAmount}</span>
              <ArrowRight className="w-4 h-4 text-[#FF8A3D]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
