import type { RuntimeEnv } from "./runtimeEnv.ts";

/**
 * Minimal SQL surface shared by Cloudflare D1 (Worker `env.DB`) and the local
 * `node:sqlite` adapter. Both run the same SQLite dialect, so every query in the
 * app is written once and works in `npm run dev` and on the edge.
 */
export interface SqlStatement {
  bind(...values: unknown[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface SqlDatabase {
  prepare(query: string): SqlStatement;
  exec?(query: string): Promise<unknown>;
}

const STATE_ROW_ID = "primary";

function isSqlDatabase(value: unknown): value is SqlDatabase {
  return Boolean(
    value &&
      typeof value === "object" &&
      typeof (value as { prepare?: unknown }).prepare === "function"
  );
}

let localDatabase: SqlDatabase | null = null;

/** Node runtimes register their SQLite file here; Workers pass `env.DB` instead. */
export function registerLocalDatabase(db: SqlDatabase | null): void {
  localDatabase = db;
}

/** Prefers the platform binding (`env.DB` on Cloudflare) and falls back to Node SQLite. */
export function resolveDatabase(env?: RuntimeEnv): SqlDatabase | null {
  const binding = env ? env.DB : undefined;
  if (isSqlDatabase(binding)) return binding;
  return localDatabase;
}

export function isDatabaseConfigured(env?: RuntimeEnv): boolean {
  return Boolean(resolveDatabase(env));
}

export interface StateReadResult {
  /** false only for a failed query — callers must not overwrite the remote state then. */
  ok: boolean;
  payload: string | null;
}

export async function loadStateRow(db: SqlDatabase): Promise<StateReadResult> {
  try {
    const row = await db
      .prepare("SELECT payload FROM app_state WHERE id = ?")
      .bind(STATE_ROW_ID)
      .first<{ payload?: string }>();
    return { ok: true, payload: typeof row?.payload === "string" ? row.payload : null };
  } catch (error) {
    console.warn("Database state read failed; retaining in-memory state:", error);
    return { ok: false, payload: null };
  }
}

export async function saveStateRow(db: SqlDatabase, stateJson: string): Promise<boolean> {
  try {
    await db
      .prepare(
        "INSERT INTO app_state (id, payload, updated_at) VALUES (?, ?, ?) " +
          "ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at"
      )
      .bind(STATE_ROW_ID, stateJson, new Date().toISOString())
      .run();
    return true;
  } catch (error) {
    console.warn("Database state write failed:", error);
    return false;
  }
}
