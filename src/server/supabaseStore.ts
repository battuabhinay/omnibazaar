export type RuntimeEnv = Record<string, string | undefined>;

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function readEnv(key: string, env?: RuntimeEnv): string {
  if (env && typeof env[key] === "string") {
    return stripWrappingQuotes(env[key] as string);
  }
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return stripWrappingQuotes(process.env[key] as string);
  }
  return "";
}

function isPlaceholderKey(key: string): boolean {
  if (!key || key.length < 16) return true;
  if (key === "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...") return true;
  const normalized = key.toLowerCase();
  if (normalized.includes("yourkeyhere") || normalized.includes("your_")) return true;
  return false;
}

export function getSupabaseConfig(env?: RuntimeEnv) {
  const url = (
    readEnv("SUPABASE_URL", env) ||
    readEnv("NEXT_PUBLIC_SUPABASE_URL", env) ||
    readEnv("VITE_SUPABASE_URL", env) ||
    ""
  ).replace(/\/+$/, "");
  const serviceKey =
    readEnv("SUPABASE_SECRET_KEY", env) ||
    readEnv("SUPABASE_SERVICE_ROLE_KEY", env);
  const anonKey =
    readEnv("SUPABASE_ANON_KEY", env) ||
    readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", env) ||
    readEnv("VITE_SUPABASE_ANON_KEY", env) ||
    readEnv("SUPABASE_PUBLISHABLE_KEY", env) ||
    readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", env) ||
    readEnv("VITE_SUPABASE_PUBLISHABLE_KEY", env) ||
    "";

  const validUrl = Boolean(
    url &&
      url.startsWith("https://") &&
      !url.includes("your-project-id.supabase.co")
  );
  const validServiceKey = !isPlaceholderKey(serviceKey);
  const validAnonKey = !isPlaceholderKey(anonKey);

  return {
    configured: validUrl && validServiceKey,
    authConfigured: validUrl && (validAnonKey || validServiceKey),
    url: validUrl ? url : "",
    serviceKey: validServiceKey ? serviceKey : "",
    anonKey: validAnonKey ? anonKey : "",
    authKey: validAnonKey ? anonKey : validServiceKey ? serviceKey : "",
  };
}

export function isSupabaseConfigured(env?: RuntimeEnv): boolean {
  return getSupabaseConfig(env).configured;
}

export function getConfiguredOwnerEmail(env?: RuntimeEnv): string | null {
  const raw = readEnv("OWNER_ADMIN_EMAIL", env).toLowerCase();
  if (!raw || raw === "[your_owner_email]" || !raw.includes("@")) {
    return null;
  }
  return raw;
}

export interface SupabaseLoadResult<T> {
  ok: boolean;
  data: T | null;
}

export async function loadStateFromSupabase<T>(env?: RuntimeEnv): Promise<T | null> {
  const result = await loadStateFromSupabaseWithStatus<T>(env);
  return result.data;
}

export async function loadStateFromSupabaseWithStatus<T>(
  env?: RuntimeEnv
): Promise<SupabaseLoadResult<T>> {
  const { configured, url, serviceKey } = getSupabaseConfig(env);
  if (!configured) return { ok: false, data: null };

  try {
    const res = await fetch(
      `${url}/rest/v1/swiftbazaar_state?id=eq.primary&select=payload`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    if (!res.ok) {
      const details = await res.text();
      console.warn("Supabase state read failed:", res.status, details);
      return { ok: false, data: null };
    }
    const rows = (await res.json()) as Array<{ payload?: T }>;
    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.payload) {
      return { ok: true, data: rows[0].payload };
    }
    return { ok: true, data: null };
  } catch (err) {
    console.warn("Supabase state read failed; retaining local state:", err);
    return { ok: false, data: null };
  }
}

export async function saveStateToSupabase<T>(state: T, env?: RuntimeEnv): Promise<void> {
  const { configured, url, serviceKey } = getSupabaseConfig(env);
  if (!configured) return;

  try {
    const res = await fetch(`${url}/rest/v1/swiftbazaar_state`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        id: "primary",
        payload: state,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      const msg = await res.text();
      console.warn("Supabase state sync warning:", res.status, msg);
    }
  } catch (err) {
    console.warn("Supabase state sync failed:", err);
  }
}
