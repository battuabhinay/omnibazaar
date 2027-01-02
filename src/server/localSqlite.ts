import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { SqlDatabase, SqlStatement } from "./sqlDatabase.ts";

/** `node:sqlite` only binds null, number, bigint, string and Uint8Array. */
function toSqliteValue(value: unknown): null | number | bigint | string | Uint8Array {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number" || typeof value === "bigint" || typeof value === "string") {
    return value;
  }
  if (value instanceof Uint8Array) return value;
  return JSON.stringify(value);
}

class LocalSqliteStatement implements SqlStatement {
  constructor(
    private readonly database: DatabaseSync,
    private readonly sql: string,
    private readonly params: Array<null | number | bigint | string | Uint8Array> = []
  ) {}

  bind(...values: unknown[]): SqlStatement {
    return new LocalSqliteStatement(this.database, this.sql, values.map(toSqliteValue));
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const row = this.database.prepare(this.sql).get(...this.params);
    return (row ?? null) as T | null;
  }

  async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
    const rows = this.database.prepare(this.sql).all(...this.params);
    return { results: rows as T[] };
  }

  async run(): Promise<unknown> {
    return this.database.prepare(this.sql).run(...this.params);
  }
}

/**
 * Opens (creating if needed) the local SQLite file that stands in for Cloudflare
 * D1 during development, and applies the migration SQL so both environments
 * always share one schema.
 */
export function openLocalSqliteDatabase(filePath: string, schemaSqlPath: string): SqlDatabase {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const database = new DatabaseSync(filePath);
  if (fs.existsSync(schemaSqlPath)) {
    database.exec(fs.readFileSync(schemaSqlPath, "utf-8"));
  }
  const migration0002 = path.join(path.dirname(schemaSqlPath), "0002_auth_and_location.sql");
  if (fs.existsSync(migration0002)) {
    const sql = fs.readFileSync(migration0002, "utf-8");
    for (const stmt of sql.split(";")) {
      const trimmed = stmt.trim();
      if (!trimmed) continue;
      try {
        database.exec(trimmed);
      } catch (err) {
        const msg = String(err instanceof Error ? err.message : err).toLowerCase();
        // Safe to re-run when columns already exist in local SQLite file
        if (!msg.includes("duplicate column")) throw err;
      }
    }
  }
  return {
    prepare: (sql: string) => new LocalSqliteStatement(database, sql),
    exec: async (sql: string) => database.exec(sql),
  };
}
