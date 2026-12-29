import { resolveDatabase } from "./sqlDatabase.ts";
import type { RuntimeEnv } from "./runtimeEnv.ts";

// Only these fields are saved. Never add passwords, OTPs, ID numbers or bank details.
const SAFE_KEYS = new Set([
  "id", "orderId", "productId", "supplierId", "riderId", "categoryId", "status", "items",
  "quantity", "price", "mrp", "availableStock", "totalAmount", "paymentMethod", "isOnline", "isActive",
]);

function pick(value: unknown, depth = 0): unknown {
  if (depth > 3 || !value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => pick(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => SAFE_KEYS.has(key) || key === "product")
      .map(([key, v]) => [key, pick(v, depth + 1)])
  );
}

export async function recordActivity(
  env: RuntimeEnv | undefined,
  entry: { userId: string | null; role: string; method: string; path: string; status: number; body: unknown }
): Promise<void> {
  const db = resolveDatabase(env);
  // Reads and frequent GPS pings are skipped
  if (!db || entry.method === "GET" || /location/i.test(entry.path)) return;
  try {
    await db
      .prepare(
        "INSERT INTO activity_log (created_at, user_id, role, method, path, status, details) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        new Date().toISOString(), entry.userId, entry.role, entry.method, entry.path, entry.status,
        JSON.stringify(pick(entry.body) ?? null).slice(0, 4000)
      )
      .run();
  } catch (error) {
    console.warn("Activity log write failed:", error);
  }
}
