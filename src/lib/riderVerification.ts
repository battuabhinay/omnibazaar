import type { DeliveryPartner, RiderVerificationStatus } from "../types/marketplace.ts";

export interface RiderDocumentCheck {
  key: "fullName" | "phone" | "vehicleNumber" | "drivingLicense" | "aadhaar";
  label: string;
  value: string;
  valid: boolean;
  detail: string;
}

export interface RiderDocumentValidationResult {
  valid: boolean;
  issues: string[];
  checks: RiderDocumentCheck[];
  normalizedVehicle: string;
  normalizedDl: string;
  maskedAadhaar: string;
}

export const RIDER_REJECTION_PRESETS = [
  "Driving license invalid or expired",
  "Vehicle RC number mismatch",
  "Aadhaar last 4 digits invalid",
  "Name mismatch on documents",
  "Phone number unreachable for KYC check",
];

/**
 * Returns the effective verification status for both new and legacy seeded riders.
 */
export function getEffectiveRiderStatus(
  rider: Pick<DeliveryPartner, "isVerified" | "verificationStatus">
): RiderVerificationStatus {
  if (
    rider.verificationStatus === "pending" ||
    rider.verificationStatus === "approved" ||
    rider.verificationStatus === "rejected"
  ) {
    return rider.verificationStatus;
  }
  return rider.isVerified ? "approved" : "pending";
}

/**
 * Masks any Aadhaar input strictly down to the last 4 digits (XXXX-XXXX-1234).
 * Full 12-digit Aadhaar numbers are never returned or persisted.
 */
export function maskAadhaarNumber(raw: string | undefined | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length < 4) {
    return "";
  }
  const last4 = digits.slice(-4);
  return `XXXX-XXXX-${last4}`;
}

export function isValidIndianVehicleNumber(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, " ");
  const compact = cleaned.replace(/[\s-]/g, "");
  // Standard Indian RC (e.g. TS09EQ9988, MH12AB1234, DL1CAA1234) or BH series (22BH1234AA)
  return (
    /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(compact) ||
    /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(compact)
  );
}

export function isValidIndianDrivingLicense(raw: string): boolean {
  const compact = raw.trim().toUpperCase().replace(/[\s-/]/g, "");
  // Indian DL format starts with 2-letter state code + 2-digit RTO + 4..16 alphanumeric chars
  return /^[A-Z]{2}\d{2}[A-Z0-9]{4,16}$/.test(compact) && /\d{4,}/.test(compact);
}

/**
 * Validates rider KYC document formats consistently across server APIs and the Owner review modal.
 */
export function validateRiderDocuments(input: {
  fullName?: string;
  phone?: string;
  vehicleType?: DeliveryPartner["vehicleType"];
  vehicleNumber?: string;
  drivingLicense?: string;
  aadhaarNumber?: string;
}): RiderDocumentValidationResult {
  const fullName = String(input.fullName || "").trim();
  const phoneRaw = String(input.phone || "").trim();
  const phoneDigits = phoneRaw.replace(/\D/g, "");
  const vehicleType = input.vehicleType || "ev_scooter";
  const isBicycle = vehicleType === "bicycle";

  const rawVehicle = String(input.vehicleNumber || "").trim().toUpperCase();
  const rawDl = String(input.drivingLicense || "").trim().toUpperCase();
  const maskedAadhaar = maskAadhaarNumber(input.aadhaarNumber);

  const normalizedVehicle = isBicycle
    ? !rawVehicle || rawVehicle === "NA" || rawVehicle === "N/A" || rawVehicle === "NONE"
      ? "BICYCLE"
      : rawVehicle
    : rawVehicle.replace(/\s+/g, " ");

  const normalizedDl = isBicycle
    ? !rawDl || rawDl === "NA" || rawDl === "N/A" || rawDl === "NONE" || rawDl === "EXEMPT"
      ? "EXEMPT"
      : rawDl
    : rawDl.replace(/\s+/g, " ");

  const checks: RiderDocumentCheck[] = [];
  const issues: string[] = [];

  // 1. Full Name
  const nameValid = fullName.length >= 2 && /[a-zA-Z]/.test(fullName);
  checks.push({
    key: "fullName",
    label: "Full Name",
    value: fullName || "Missing",
    valid: nameValid,
    detail: nameValid
      ? "Looks valid. Cross-check against DL and Aadhaar."
      : "Enter the rider's full legal name (at least 2 letters).",
  });
  if (!nameValid) issues.push("Full name must contain at least 2 letters.");

  // 2. Phone Number
  const phoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  checks.push({
    key: "phone",
    label: "Mobile Number",
    value: phoneRaw || "Missing",
    valid: phoneValid,
    detail: phoneValid
      ? "Valid 10-digit+ mobile format. Confirm reachability by call/OTP."
      : "Enter a valid 10-digit mobile number.",
  });
  if (!phoneValid) issues.push("A valid 10-digit mobile number is required.");

  // 3. Vehicle Number (RC)
  const vehicleValid = isBicycle ? true : isValidIndianVehicleNumber(normalizedVehicle);
  checks.push({
    key: "vehicleNumber",
    label: isBicycle ? "Vehicle Registration (Bicycle)" : "Vehicle RC Number",
    value: normalizedVehicle || "Missing",
    valid: vehicleValid,
    detail: isBicycle
      ? "Bicycle / electric cycle is exempt from RTO registration."
      : vehicleValid
      ? "Matches Indian RC format. Cross-check owner/status on parivahan.gov.in."
      : "Expected Indian RC format (e.g. TS 09 EQ 9988 or MH 12 AB 1234).",
  });
  if (!vehicleValid) {
    issues.push("Vehicle registration number must match Indian RC format (e.g. TS 09 EQ 9988).");
  }

  // 4. Driving License
  const dlValid = isBicycle ? true : isValidIndianDrivingLicense(normalizedDl);
  checks.push({
    key: "drivingLicense",
    label: isBicycle ? "Driving License (Bicycle)" : "Driving License (DL)",
    value: normalizedDl || "Missing",
    valid: dlValid,
    detail: isBicycle
      ? "Bicycle riders are exempt from motor vehicle DL."
      : dlValid
      ? "Matches Indian DL format. Verify validity and expiry on parivahan.gov.in."
      : "Expected Indian DL format (e.g. TS-0920230012345 or MH12 20200012345).",
  });
  if (!dlValid) {
    issues.push("Driving license must match Indian DL format (e.g. TS-0920230012345).");
  }

  // 5. Masked Aadhaar (Last 4 digits)
  const aadhaarLast4 = maskedAadhaar ? maskedAadhaar.slice(-4) : "";
  const aadhaarValid = Boolean(aadhaarLast4) && /^\d{4}$/.test(aadhaarLast4) && aadhaarLast4 !== "0000";
  checks.push({
    key: "aadhaar",
    label: "Aadhaar (Masked Last 4)",
    value: maskedAadhaar || "Missing",
    valid: aadhaarValid,
    detail: aadhaarValid
      ? "Stored safely as masked last 4 digits only. Confirm match via DigiLocker or masked card."
      : "Provide the last 4 digits of Aadhaar (e.g. XXXX-XXXX-4412).",
  });
  if (!aadhaarValid) {
    issues.push("Provide valid last 4 digits of Aadhaar (e.g. XXXX-XXXX-4412).");
  }

  return {
    valid: issues.length === 0,
    issues,
    checks,
    normalizedVehicle,
    normalizedDl,
    maskedAadhaar: aadhaarValid ? maskedAadhaar : "",
  };
}
