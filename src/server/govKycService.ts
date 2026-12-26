import type { RuntimeEnv } from "./supabaseStore.ts";
import { validateRiderDocuments } from "../lib/riderVerification.ts";
import type {
  DeliveryPartner,
  GovVerificationCheck,
  GovVerificationSummary,
} from "../types/marketplace.ts";

export interface GovKycConfig {
  configured: boolean;
  provider: string;
  baseUrl: string;
  apiKey: string;
  clientId: string;
  clientSecret: string;
  dlPath: string;
  rcPath: string;
  identityPath: string;
  autoDecide: boolean;
  requireIdentityApi: boolean;
}

const OFFICIAL_URLS = {
  dl: "https://sarathi.parivahan.gov.in/",
  rc: "https://parivahan.gov.in/parivahan/",
  identity: "https://www.digilocker.gov.in/",
};

function readEnvValue(key: string, env?: RuntimeEnv): string {
  const fromBinding = env?.[key];
  const fromProc =
    typeof process !== "undefined" && process?.env ? process.env[key] : undefined;
  const raw = typeof fromBinding === "string" && fromBinding.trim() ? fromBinding : fromProc || "";
  return raw.trim().replace(/^["']|["']$/g, "");
}

export function getGovKycConfig(env?: RuntimeEnv): GovKycConfig {
  const apiKey = readEnvValue("KYC_API_KEY", env);
  const clientId = readEnvValue("KYC_CLIENT_ID", env);
  const clientSecret = readEnvValue("KYC_CLIENT_SECRET", env);
  const explicitProvider = readEnvValue("KYC_PROVIDER", env).toLowerCase();
  const explicitBaseUrl = readEnvValue("KYC_API_BASE_URL", env).replace(/\/+$/, "");

  const hasCredentials = Boolean(apiKey || (clientId && clientSecret));
  const provider = explicitProvider || (hasCredentials && explicitBaseUrl ? "custom" : hasCredentials ? "surepass" : "none");

  const defaultBaseUrl =
    provider === "surepass"
      ? "https://kyc-api.surepass.io"
      : provider === "cashfree"
      ? "https://api.cashfree.com/verification"
      : "";

  const baseUrl = explicitBaseUrl || defaultBaseUrl;
  const configured = Boolean(hasCredentials && baseUrl && provider !== "none");

  const dlPath =
    readEnvValue("KYC_DL_PATH", env) ||
    (provider === "surepass"
      ? "/api/v1/driving-license/driving-license"
      : provider === "cashfree"
      ? "/driving-license"
      : "/driving-license/verify");

  const rcPath =
    readEnvValue("KYC_RC_PATH", env) ||
    (provider === "surepass"
      ? "/api/v1/rc/rc-full"
      : provider === "cashfree"
      ? "/vehicle-rc"
      : "/vehicle-rc/verify");

  const identityPath = readEnvValue("KYC_IDENTITY_PATH", env);
  const autoDecideRaw = readEnvValue("KYC_AUTO_DECIDE", env).toLowerCase();
  const autoDecide = autoDecideRaw !== "false";
  const requireIdentityApi = readEnvValue("KYC_REQUIRE_IDENTITY_API", env).toLowerCase() === "true";

  return {
    configured,
    provider,
    baseUrl,
    apiKey,
    clientId,
    clientSecret,
    dlPath,
    rcPath,
    identityPath,
    autoDecide,
    requireIdentityApi,
  };
}

function normalizeName(value: string): string {
  return value
    .toUpperCase()
    .replace(/\b(MR|MRS|MS|SHRI|SRI|SMT|DR|KUMAR)\b\.?/g, " ")
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function namesLikelyMatch(expectedName: string, govName: string): boolean {
  const a = normalizeName(expectedName);
  const b = normalizeName(govName);
  if (!a || !b) return true; // If gov API omitted name, do not reject solely on blank
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const aTokens = a.split(" ").filter((t) => t.length >= 2);
  const bTokens = b.split(" ").filter((t) => t.length >= 2);
  if (aTokens.length === 0 || bTokens.length === 0) return true;
  const overlap = aTokens.filter((t) => bTokens.includes(t)).length;
  return overlap / Math.min(aTokens.length, bTokens.length) >= 0.5;
}

function parsePossibleDate(raw: unknown): Date | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const dt = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isDateExpired(raw: unknown): { expired: boolean; formatted: string } {
  const dt = parsePossibleDate(raw);
  if (!dt) return { expired: false, formatted: "" };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return {
    expired: dt.getTime() < today.getTime(),
    formatted: dt.toISOString().slice(0, 10),
  };
}

function buildProviderHeaders(config: GovKycConfig): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (config.provider === "cashfree") {
    if (config.clientId) headers["x-client-id"] = config.clientId;
    if (config.clientSecret) headers["x-client-secret"] = config.clientSecret;
    if (config.apiKey && !config.clientSecret) headers.Authorization = `Bearer ${config.apiKey}`;
  } else {
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
      headers["x-api-key"] = config.apiKey;
    }
    if (config.clientId) headers["x-client-id"] = config.clientId;
    if (config.clientSecret) headers["x-client-secret"] = config.clientSecret;
  }
  return headers;
}

function extractPayload(json: any): any {
  if (!json || typeof json !== "object") return {};
  return json.data && typeof json.data === "object" ? json.data : json;
}

async function callProviderPost(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; json: any; networkError?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { ok: false, status: 0, json: {}, networkError: msg };
  }
}

async function verifyDrivingLicenseWithProvider(
  config: GovKycConfig,
  input: { fullName: string; drivingLicense: string; dob?: string }
): Promise<GovVerificationCheck> {
  const compactDl = input.drivingLicense.toUpperCase().replace(/[\s-]/g, "");
  const body: Record<string, unknown> =
    config.provider === "surepass"
      ? { id_number: compactDl, ...(input.dob ? { dob: input.dob } : {}) }
      : config.provider === "cashfree"
      ? { dl_number: compactDl, ...(input.dob ? { dob: input.dob } : {}) }
      : {
          drivingLicense: input.drivingLicense,
          idNumber: compactDl,
          fullName: input.fullName,
          ...(input.dob ? { dob: input.dob } : {}),
        };

  const result = await callProviderPost(
    `${config.baseUrl}${config.dlPath}`,
    buildProviderHeaders(config),
    body
  );

  if (result.networkError) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Could not reach verification gateway (${result.networkError}). Kept pending for manual review.`,
      officialUrl: OFFICIAL_URLS.dl,
    };
  }

  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();

  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Verification gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}. Check KYC_API_KEY configuration.`,
      officialUrl: OFFICIAL_URLS.dl,
    };
  }

  const explicitlyInvalid =
    result.status === 404 ||
    result.status === 422 ||
    result.json?.success === false ||
    data?.valid === false ||
    String(data?.status || "").toUpperCase() === "INVALID" ||
    String(data?.status || "").toUpperCase() === "NOT_FOUND";

  if (explicitlyInvalid) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: message || "Driving license could not be verified on Sarathi / Parivahan.",
      officialUrl: OFFICIAL_URLS.dl,
    };
  }

  const dlStatus = String(
    data?.dl_status || data?.status || data?.license_status || data?.validity_status || ""
  )
    .toUpperCase()
    .trim();
  if (
    dlStatus &&
    /(EXPIRED|SUSPENDED|REVOKED|CANCELLED|INACTIVE|BLOCKED|DISQUALIFIED)/.test(dlStatus)
  ) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Driving license status reported as ${dlStatus} on Sarathi / Parivahan.`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }

  const expiryRaw =
    data?.doe ||
    data?.expiry_date ||
    data?.validity?.non_transport ||
    data?.dl_validity?.non_transport?.to;
  const expiryCheck = isDateExpired(expiryRaw);
  if (expiryCheck.expired) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Driving license expired on ${expiryCheck.formatted}.`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }

  const govName = String(data?.name || data?.holder_name || data?.full_name || "").trim();
  if (govName && !namesLikelyMatch(input.fullName, govName)) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "failed",
      detail: `Name on Driving License ("${govName}") does not match applicant name ("${input.fullName}").`,
      officialUrl: OFFICIAL_URLS.dl,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }

  if (!result.ok) {
    return {
      key: "driving_license",
      label: "Driving License (DL)",
      platform: "Sarathi / Parivahan",
      status: "error",
      detail: `Unexpected gateway response (HTTP ${result.status})${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.dl,
    };
  }

  return {
    key: "driving_license",
    label: "Driving License (DL)",
    platform: "Sarathi / Parivahan",
    status: "verified",
    detail: `Verified active via ${config.provider}${govName ? ` (Holder: ${govName})` : ""}${expiryCheck.formatted ? ` · Valid till ${expiryCheck.formatted}` : ""}.`,
    officialUrl: OFFICIAL_URLS.dl,
    referenceId:
      typeof data?.client_id === "string"
        ? data.client_id
        : typeof data?.reference_id === "string"
        ? data.reference_id
        : undefined,
  };
}

async function verifyVehicleRcWithProvider(
  config: GovKycConfig,
  input: { fullName: string; vehicleNumber: string }
): Promise<GovVerificationCheck> {
  const compactRc = input.vehicleNumber.toUpperCase().replace(/[\s-]/g, "");
  const body: Record<string, unknown> =
    config.provider === "surepass"
      ? { id_number: compactRc }
      : config.provider === "cashfree"
      ? { vehicle_number: compactRc }
      : {
          vehicleNumber: input.vehicleNumber,
          idNumber: compactRc,
          fullName: input.fullName,
        };

  const result = await callProviderPost(
    `${config.baseUrl}${config.rcPath}`,
    buildProviderHeaders(config),
    body
  );

  if (result.networkError) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Could not reach verification gateway (${result.networkError}). Kept pending for manual review.`,
      officialUrl: OFFICIAL_URLS.rc,
    };
  }

  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();

  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Verification gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}. Check KYC_API_KEY configuration.`,
      officialUrl: OFFICIAL_URLS.rc,
    };
  }

  const explicitlyInvalid =
    result.status === 404 ||
    result.status === 422 ||
    result.json?.success === false ||
    data?.valid === false ||
    String(data?.status || "").toUpperCase() === "INVALID" ||
    String(data?.status || "").toUpperCase() === "NOT_FOUND";

  if (explicitlyInvalid) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: message || "Vehicle RC number not found on Vahan / Parivahan.",
      officialUrl: OFFICIAL_URLS.rc,
    };
  }

  const rcStatus = String(data?.rc_status || data?.status || "").toUpperCase().trim();
  const blacklistStatus = String(data?.blacklist_status || "").toUpperCase().trim();
  if (
    blacklistStatus &&
    !["NA", "N/A", "NONE", "NO", "CLEAN", "FALSE"].includes(blacklistStatus)
  ) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle RC is flagged / blacklisted (${blacklistStatus}) on Vahan / Parivahan.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }
  if (rcStatus && /(CANCELLED|SUSPENDED|STOLEN|INACTIVE|SCRAPPED|EXPIRED)/.test(rcStatus)) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle RC status reported as ${rcStatus} on Vahan / Parivahan.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }

  const fitCheck = isDateExpired(data?.fit_up_to || data?.rc_expiry_date || data?.fitness_upto);
  if (fitCheck.expired) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "failed",
      detail: `Vehicle fitness / RC expired on ${fitCheck.formatted}.`,
      officialUrl: OFFICIAL_URLS.rc,
      referenceId: typeof data?.client_id === "string" ? data.client_id : undefined,
    };
  }

  if (!result.ok) {
    return {
      key: "vehicle_rc",
      label: "Vehicle Registration (RC)",
      platform: "Vahan / Parivahan",
      status: "error",
      detail: `Unexpected gateway response (HTTP ${result.status})${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.rc,
    };
  }

  const ownerName = String(data?.owner_name || "").trim();
  return {
    key: "vehicle_rc",
    label: "Vehicle Registration (RC)",
    platform: "Vahan / Parivahan",
    status: "verified",
    detail: `Verified active RC via ${config.provider}${ownerName ? ` (Owner: ${ownerName})` : ""}${fitCheck.formatted ? ` · Fit till ${fitCheck.formatted}` : ""}.`,
    officialUrl: OFFICIAL_URLS.rc,
    referenceId:
      typeof data?.client_id === "string"
        ? data.client_id
        : typeof data?.reference_id === "string"
        ? data.reference_id
        : undefined,
  };
}

async function verifyIdentityWithProvider(
  config: GovKycConfig,
  input: { fullName: string; phone: string; aadhaarMasked: string }
): Promise<GovVerificationCheck> {
  if (!config.identityPath) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: config.requireIdentityApi ? "unconfigured" : "skipped",
      detail: config.requireIdentityApi
        ? "Set KYC_IDENTITY_PATH for DigiLocker identity verification."
        : "Masked last 4 digits checked locally. Configure KYC_IDENTITY_PATH for DigiLocker e-KYC verification.",
      officialUrl: OFFICIAL_URLS.identity,
    };
  }

  const result = await callProviderPost(
    `${config.baseUrl}${config.identityPath}`,
    buildProviderHeaders(config),
    {
      fullName: input.fullName,
      phone: input.phone,
      aadhaarMasked: input.aadhaarMasked,
      aadhaarLast4: input.aadhaarMasked.slice(-4),
    }
  );

  if (result.networkError) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Could not reach DigiLocker gateway (${result.networkError}).`,
      officialUrl: OFFICIAL_URLS.identity,
    };
  }

  const data = extractPayload(result.json);
  const message = String(result.json?.message || data?.message || "").trim();

  if (result.status === 401 || result.status === 403 || result.status >= 500) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Identity gateway returned HTTP ${result.status}${message ? `: ${message}` : ""}.`,
      officialUrl: OFFICIAL_URLS.identity,
    };
  }

  const failed =
    result.status === 404 ||
    result.status === 422 ||
    result.json?.success === false ||
    data?.valid === false ||
    data?.verified === false;

  if (failed) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "failed",
      detail: message || "Identity / Aadhaar could not be verified via DigiLocker.",
      officialUrl: OFFICIAL_URLS.identity,
    };
  }

  if (!result.ok) {
    return {
      key: "identity_aadhaar",
      label: "Identity / Aadhaar (Masked)",
      platform: "DigiLocker / UIDAI",
      status: "error",
      detail: `Unexpected identity gateway response (HTTP ${result.status}).`,
      officialUrl: OFFICIAL_URLS.identity,
    };
  }

  return {
    key: "identity_aadhaar",
    label: "Identity / Aadhaar (Masked)",
    platform: "DigiLocker / UIDAI",
    status: "verified",
    detail: `Verified via DigiLocker (${config.provider}).`,
    officialUrl: OFFICIAL_URLS.identity,
    referenceId:
      typeof data?.reference_id === "string"
        ? data.reference_id
        : typeof data?.client_id === "string"
        ? data.client_id
        : undefined,
  };
}

/**
 * Runs format validation and (when configured via server env vars) live government-platform
 * verification against Sarathi/Parivahan (DL), Vahan/Parivahan (RC), and DigiLocker (Identity).
 * Never fakes a government API result when credentials are not configured.
 */
export async function runGovernmentVerification(
  rider: Pick<
    DeliveryPartner,
    "fullName" | "phone" | "vehicleType" | "vehicleNumber" | "drivingLicense" | "aadhaarNumber"
  > & { dob?: string },
  env?: RuntimeEnv
): Promise<GovVerificationSummary> {
  const checkedAt = new Date().toISOString();
  const config = getGovKycConfig(env);
  const format = validateRiderDocuments({
    fullName: rider.fullName,
    phone: rider.phone,
    vehicleType: rider.vehicleType,
    vehicleNumber: rider.vehicleNumber,
    drivingLicense: rider.drivingLicense,
    aadhaarNumber: rider.aadhaarNumber,
  });

  const isBicycle = rider.vehicleType === "bicycle";

  // 1. Always reject immediately on invalid document format
  if (!format.valid) {
    const findCheck = (k: string) => format.checks.find((c) => c.key === k);
    const dlFormat = findCheck("drivingLicense");
    const rcFormat = findCheck("vehicleNumber");
    const idFormat = findCheck("aadhaar");
    const checks: GovVerificationCheck[] = [
      {
        key: "driving_license",
        label: "Driving License (DL)",
        platform: "Sarathi / Parivahan",
        status: isBicycle ? "skipped" : dlFormat?.valid ? "unconfigured" : "failed",
        detail: isBicycle
          ? "Exempt for bicycle / electric cycle riders."
          : dlFormat?.valid
          ? "Format looks valid; government check skipped until other format errors are fixed."
          : dlFormat?.detail || "Invalid Driving License format.",
        officialUrl: OFFICIAL_URLS.dl,
      },
      {
        key: "vehicle_rc",
        label: "Vehicle Registration (RC)",
        platform: "Vahan / Parivahan",
        status: isBicycle ? "skipped" : rcFormat?.valid ? "unconfigured" : "failed",
        detail: isBicycle
          ? "Exempt for bicycle / electric cycle riders."
          : rcFormat?.valid
          ? "Format looks valid; government check skipped until other format errors are fixed."
          : rcFormat?.detail || "Invalid Vehicle RC format.",
        officialUrl: OFFICIAL_URLS.rc,
      },
      {
        key: "identity_aadhaar",
        label: "Identity / Aadhaar (Masked)",
        platform: "DigiLocker / UIDAI",
        status: idFormat?.valid ? "unconfigured" : "failed",
        detail: idFormat?.valid
          ? "Masked last 4 digits format looks valid."
          : idFormat?.detail || "Invalid Aadhaar last 4 digits.",
        officialUrl: OFFICIAL_URLS.identity,
      },
    ];
    return {
      configured: config.configured,
      provider: config.configured ? config.provider : "none",
      overallStatus: "rejected",
      checkedAt,
      summary: format.issues.join(" "),
      checks,
    };
  }

  // 2. Honest unconfigured state when no live government KYC API key is present
  if (!config.configured) {
    const checks: GovVerificationCheck[] = [
      {
        key: "driving_license",
        label: "Driving License (DL)",
        platform: "Sarathi / Parivahan",
        status: isBicycle ? "skipped" : "unconfigured",
        detail: isBicycle
          ? "Exempt for bicycle / electric cycle riders."
          : "Format valid. Live Parivahan API is not connected yet — verify manually on Sarathi or configure KYC_API_KEY in server env.",
        officialUrl: OFFICIAL_URLS.dl,
      },
      {
        key: "vehicle_rc",
        label: "Vehicle Registration (RC)",
        platform: "Vahan / Parivahan",
        status: isBicycle ? "skipped" : "unconfigured",
        detail: isBicycle
          ? "Exempt for bicycle / electric cycle riders."
          : "Format valid. Live Vahan API is not connected yet — verify manually on Parivahan or configure KYC_API_KEY in server env.",
        officialUrl: OFFICIAL_URLS.rc,
      },
      {
        key: "identity_aadhaar",
        label: "Identity / Aadhaar (Masked)",
        platform: "DigiLocker / UIDAI",
        status: "unconfigured",
        detail:
          "Masked last 4 digits valid. Live DigiLocker API is not connected yet — verify identity via DigiLocker or call before approving.",
        officialUrl: OFFICIAL_URLS.identity,
      },
    ];
    return {
      configured: false,
      provider: "none",
      overallStatus: "pending_manual",
      checkedAt,
      summary:
        "All document formats passed. Live government verification API is not connected yet (set KYC_PROVIDER and KYC_API_KEY on Cloudflare Pages/server for automatic Parivahan & DigiLocker checks). Kept pending for manual review.",
      checks,
    };
  }

  // 3. Live government verification provider calls (server-side only)
  const [dlCheck, rcCheck, idCheck] = await Promise.all([
    isBicycle
      ? Promise.resolve<GovVerificationCheck>({
          key: "driving_license",
          label: "Driving License (DL)",
          platform: "Sarathi / Parivahan",
          status: "skipped",
          detail: "Exempt for bicycle / electric cycle riders.",
          officialUrl: OFFICIAL_URLS.dl,
        })
      : verifyDrivingLicenseWithProvider(config, {
          fullName: rider.fullName,
          drivingLicense: format.normalizedDl,
          dob: rider.dob,
        }),
    isBicycle
      ? Promise.resolve<GovVerificationCheck>({
          key: "vehicle_rc",
          label: "Vehicle Registration (RC)",
          platform: "Vahan / Parivahan",
          status: "skipped",
          detail: "Exempt for bicycle / electric cycle riders.",
          officialUrl: OFFICIAL_URLS.rc,
        })
      : verifyVehicleRcWithProvider(config, {
          fullName: rider.fullName,
          vehicleNumber: format.normalizedVehicle,
        }),
    verifyIdentityWithProvider(config, {
      fullName: rider.fullName,
      phone: rider.phone,
      aadhaarMasked: format.maskedAadhaar,
    }),
  ]);

  const checks = [dlCheck, rcCheck, idCheck];
  const failedChecks = checks.filter((c) => c.status === "failed");
  const errorOrUnconfigured = checks.filter(
    (c) => c.status === "error" || (c.status === "unconfigured" && c.key !== "identity_aadhaar")
  );
  const identityBlocking =
    config.requireIdentityApi && (idCheck.status === "unconfigured" || idCheck.status === "error");

  if (failedChecks.length > 0) {
    return {
      configured: true,
      provider: config.provider,
      overallStatus: "rejected",
      checkedAt,
      summary: failedChecks.map((c) => `${c.platform}: ${c.detail}`).join(" "),
      checks,
    };
  }

  if (errorOrUnconfigured.length > 0 || identityBlocking) {
    const reasons = [
      ...errorOrUnconfigured.map((c) => `${c.platform}: ${c.detail}`),
      ...(identityBlocking ? [`${idCheck.platform}: ${idCheck.detail}`] : []),
    ];
    return {
      configured: true,
      provider: config.provider,
      overallStatus: "pending_manual",
      checkedAt,
      summary: `Could not complete all automatic government checks. Kept pending for manual review. ${reasons.join(" ")}`,
      checks,
    };
  }

  return {
    configured: true,
    provider: config.provider,
    overallStatus: config.autoDecide ? "approved" : "pending_manual",
    checkedAt,
    summary: config.autoDecide
      ? `All required checks verified via ${config.provider}. Delivery partner automatically approved.`
      : `All required checks verified via ${config.provider}. Ready for owner approval.`,
    checks,
  };
}
