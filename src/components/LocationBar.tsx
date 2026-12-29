import React, { useState } from "react";
import {
  MapPin,
  ChevronDown,
  Clock,
  Plus,
  Navigation,
  CheckCircle2,
  Building,
  Home as HomeIcon,
  Loader2,
} from "lucide-react";
import type { CustomerAddress, ServiceArea } from "../types/marketplace";

interface LocationBarProps {
  currentAddress: CustomerAddress;
  savedAddresses: CustomerAddress[];
  serviceAreas: ServiceArea[];
  onSelectAddress: (address: CustomerAddress) => void;
  onAddNewAddress: (address: Partial<CustomerAddress>) => void;
}

export const LocationBar: React.FC<LocationBarProps> = ({
  currentAddress,
  savedAddresses,
  serviceAreas,
  onSelectAddress,
  onAddNewAddress,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [isAddingNew, setIsAddingNew] = useState(false);

  // New address form state
  const [newLabel, setNewLabel] = useState<"Home" | "Work" | "Other">("Home");
  const [newFlat, setNewFlat] = useState("");
  const [newArea, setNewArea] = useState("");
  const [newLandmark, setNewLandmark] = useState("");
  const [newCity, setNewCity] = useState("Hyderabad");
  const [newState, setNewState] = useState("Telangana");
  const [newPin, setNewPin] = useState("500081");
  const [detectedCoords, setDetectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const fetchCurrentLocation = async (applyDirectly: boolean) => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError("Location services are not supported in this browser.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        let addressLine1 = `Current Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        let landmark = "";
        let city = currentAddress.city || "Hyderabad";
        let state = currentAddress.state || "Telangana";
        let pinCode = currentAddress.pinCode || "500081";

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { headers: { Accept: "application/json" } }
          );
          if (res.ok) {
            const data = await res.json();
            const a = data?.address || {};
            const areaParts = [
              a.house_number,
              a.building || a.amenity,
              a.road,
              a.suburb || a.neighbourhood || a.residential,
            ].filter(Boolean);
            if (areaParts.length > 0) {
              addressLine1 = areaParts.join(", ");
            } else if (data?.display_name) {
              addressLine1 = String(data.display_name).split(",").slice(0, 3).join(", ").trim();
            }
            city = a.city || a.town || a.village || a.county || city;
            state = a.state || state;
            pinCode = a.postcode || pinCode;
            landmark = a.neighbourhood || a.suburb || "";
          }
        } catch {
          // Reverse geocoding optional; keep accurate GPS coordinates
        }

        setDetectedCoords({ lat, lng });
        setLocating(false);

        if (applyDirectly) {
          onSelectAddress({
            id: `gps-${Date.now()}`,
            userId: currentAddress.userId || "usr-cust-1",
            label: "Other",
            recipientName: currentAddress.recipientName || "Customer",
            phone: currentAddress.phone || "",
            addressLine1,
            landmark,
            city,
            state,
            pinCode,
            lat,
            lng,
            isDefault: false,
          });
          setModalOpen(false);
        } else {
          setNewArea(addressLine1);
          if (landmark) setNewLandmark(landmark);
          setNewCity(city);
          setNewState(state);
          setNewPin(String(pinCode).replace(/\s+/g, "").slice(0, 6));
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError("Location permission denied. Please allow location access or enter your address manually.");
        } else if (err.code === err.TIMEOUT) {
          setLocationError("Location request timed out. Please try again.");
        } else {
          setLocationError("Unable to detect current location. Please enter your address manually.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFlat || !newArea || !newPin) return;

    onAddNewAddress({
      label: newLabel,
      recipientName: currentAddress.recipientName || "Customer",
      phone: currentAddress.phone || "",
      addressLine1: `${newFlat}, ${newArea}`,
      landmark: newLandmark,
      city: newCity,
      state:
        newState ||
        (newCity === "Hyderabad"
          ? "Telangana"
          : newCity === "Bengaluru"
          ? "Karnataka"
          : newCity === "Mumbai"
          ? "Maharashtra"
          : "India"),
      pinCode: newPin,
      lat: detectedCoords?.lat ?? currentAddress.lat ?? 17.4475,
      lng: detectedCoords?.lng ?? currentAddress.lng ?? 78.3912,
      isDefault: true,
    });

    setDetectedCoords(null);
    setLocationError(null);
    setIsAddingNew(false);
    setModalOpen(false);
  };

  return (
    <>
      <div className="bg-[#14284B] text-[#EEF0F4] py-2 px-4 sm:px-6 lg:px-8 border-b border-[#194E3E]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          {/* Location Selector Trigger */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[#FF8A3D] font-medium flex items-center gap-1.5 shrink-0">
              <MapPin className="w-3.5 h-3.5" />
              Delivering to
            </span>
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-1.5 font-medium text-white hover:text-[#E5C98B] transition-colors text-left cursor-pointer"
            >
              <span className="font-semibold">{currentAddress.label}</span>
              <span className="text-[#FF8A3D]/70">·</span>
              <span className="truncate max-w-[240px] sm:max-w-xs md:max-w-md text-[#EEF0F4]/90">
                {currentAddress.addressLine1}, {currentAddress.city} ({currentAddress.pinCode})
              </span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#FF8A3D]" />
            </button>
          </div>

          {/* Unboxed Delivery Promise */}
          <div className="flex items-center gap-3 text-[#EEF0F4]/90 shrink-0">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#FF8A3D]" />
              5–10 Min Concierge Delivery
            </span>
            <span className="text-[#FF8A3D]/60 hidden lg:inline" aria-hidden="true">·</span>
            <span className="hidden lg:inline text-[#EEF0F4]/80">
              Flat ₹20 Prepaid Delivery
            </span>
          </div>
        </div>
      </div>

      {/* Address Selection Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Choose Delivery Address</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Suppliers and delivery ETA update automatically based on your location
                </p>
              </div>
              <button
                onClick={() => {
                  setModalOpen(false);
                  setIsAddingNew(false);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="p-5 max-h-[70vh] overflow-y-auto space-y-4">
              {locationError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  {locationError}
                </div>
              )}

              {!isAddingNew ? (
                <>
                  {/* Use Current GPS Location */}
                  <button
                    type="button"
                    onClick={() => void fetchCurrentLocation(true)}
                    disabled={locating}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#14284B] hover:bg-[#213B6B] active:scale-[0.99] text-[#F6F7F9] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#FF8A3D]" />
                    ) : (
                      <Navigation className="w-4 h-4 text-[#FF8A3D]" />
                    )}
                    <span>{locating ? "Detecting Your Current Location..." : "Use Current Location (GPS)"}</span>
                  </button>

                  {/* Saved Addresses */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Saved Addresses
                    </p>
                    {savedAddresses.map((addr) => {
                      const isSelected = addr.id === currentAddress.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => {
                            onSelectAddress(addr);
                            setModalOpen(false);
                          }}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                            isSelected
                              ? "border-emerald-600 bg-emerald-50/60 shadow-xs"
                              : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg mt-0.5 ${isSelected ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                              {addr.label === "Home" ? (
                                <HomeIcon className="w-4 h-4" />
                              ) : (
                                <Building className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">{addr.label}</span>
                                {addr.isDefault && (
                                  <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded font-medium">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {addr.addressLine1}
                                {addr.landmark ? `, Near ${addr.landmark}` : ""}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                {addr.city}, {addr.state} - {addr.pinCode}
                              </p>
                            </div>
                          </div>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-1" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Switch to Operational Towns / Hubs */}
                  <div className="pt-2">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Popular Quick-Commerce Hubs
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {serviceAreas.map((area) => (
                        <button
                          key={area.id}
                          onClick={() => {
                            onSelectAddress({
                              id: `quick-${area.id}`,
                              userId: "usr-cust-1",
                              label: "Other",
                              recipientName: "Aarav Sharma",
                              phone: "+91 98765 43210",
                              addressLine1: area.name,
                              city: area.city,
                              state: area.state,
                              pinCode: area.pinCode,
                              lat: area.centerLat,
                              lng: area.centerLng,
                              isDefault: false,
                            });
                            setModalOpen(false);
                          }}
                          className="p-2.5 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-left transition-all text-xs"
                        >
                          <div className="font-semibold text-slate-900 flex items-center justify-between">
                            <span>{area.name}</span>
                            <span className="text-[10px] font-mono text-emerald-700 font-bold">~{area.maxDeliveryMins}m</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {area.city} · PIN {area.pinCode}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Add New Address Button */}
                  <button
                    onClick={() => setIsAddingNew(true)}
                    className="w-full mt-2 py-2.5 px-4 rounded-xl border border-dashed border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Delivery Address</span>
                  </button>
                </>
              ) : (
                /* Add New Address Form */
                <form onSubmit={handleSaveNew} className="space-y-3.5">
                  <button
                    type="button"
                    onClick={() => void fetchCurrentLocation(false)}
                    disabled={locating}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-[#F6F7F9] hover:bg-[#EEF1F5] border border-[#14284B]/30 text-[#14284B] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Navigation className="w-4 h-4" />
                    )}
                    <span>{locating ? "Detecting GPS Coordinates..." : "Auto-Fill from Current Location"}</span>
                  </button>

                  {detectedCoords && (
                    <p className="text-[11px] text-[#14284B] bg-[#F6F7F9] border border-[#14284B]/20 rounded-lg px-3 py-1.5 font-mono">
                      GPS locked: {detectedCoords.lat.toFixed(5)}, {detectedCoords.lng.toFixed(5)}
                    </p>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Address Label
                    </label>
                    <div className="flex gap-2">
                      {(["Home", "Work", "Other"] as const).map((tag) => (
                        <button
                          type="button"
                          key={tag}
                          onClick={() => setNewLabel(tag)}
                          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                            newLabel === tag
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Flat / House No. / Building Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newFlat}
                      onChange={(e) => setNewFlat(e.target.value)}
                      placeholder="e.g. Flat 301, Emerald Towers"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Street / Locality / Area *
                    </label>
                    <input
                      type="text"
                      required
                      value={newArea}
                      onChange={(e) => setNewArea(e.target.value)}
                      placeholder="e.g. Madhapur Main Road, Hitec City"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Landmark
                      </label>
                      <input
                        type="text"
                        value={newLandmark}
                        onChange={(e) => setNewLandmark(e.target.value)}
                        placeholder="e.g. Near Metro Pillar 14"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        6-Digit PIN Code *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="500081"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 focus:border-emerald-600 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        list="omnibazaar-cities"
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                        placeholder="e.g. Hyderabad"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 bg-white"
                      />
                      <datalist id="omnibazaar-cities">
                        <option value="Hyderabad" />
                        <option value="Warangal" />
                        <option value="Karimnagar" />
                        <option value="Bengaluru" />
                        <option value="Mumbai" />
                        <option value="New Delhi" />
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        State
                      </label>
                      <input
                        type="text"
                        value={newState}
                        onChange={(e) => setNewState(e.target.value)}
                        placeholder="e.g. Telangana"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-emerald-600 bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingNew(false)}
                      className="flex-1 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                    >
                      Save & Deliver Here
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
