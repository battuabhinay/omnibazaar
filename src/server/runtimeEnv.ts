/**
 * Shared runtime environment helpers.
 *
 * On Cloudflare Workers `env` carries both string vars and bindings (D1 database,
 * Durable Object namespaces), so it is typed as an open record and every read is
 * narrowed to a string explicitly. In Node (`tsx server.ts`) `env` is undefined and
 * values come from `process.env`.
 */
export type RuntimeEnv = Record<string, unknown>;

export function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/** Reads a configuration string from the Worker env first, then process.env. */
export function readEnv(key: string, env?: RuntimeEnv): string {
  if (env && typeof env[key] === "string") {
    return stripWrappingQuotes(env[key] as string);
  }
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return stripWrappingQuotes(process.env[key] as string);
  }
  return "";
}

export function getConfiguredOwnerEmail(env?: RuntimeEnv): string | null {
  const raw = readEnv("OWNER_ADMIN_EMAIL", env).toLowerCase();
  if (!raw || raw === "[your_owner_email]" || !raw.includes("@")) {
    return null;
  }
  return raw;
}
