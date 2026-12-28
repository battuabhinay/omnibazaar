import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { marketplaceDb } from "./marketplaceDb.ts";
import { handleApiRequest } from "./apiHandler.ts";
import { realtimeBroadcaster } from "./realtimeBroadcaster.ts";
import { openLocalSqliteDatabase } from "./localSqlite.ts";
import { registerLocalDatabase } from "./sqlDatabase.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = fs.existsSync(path.join(process.cwd(), "migrations", "0001_omnibazaar.sql"))
  ? process.cwd()
  : path.resolve(__dirname, "../..");
const SCHEMA_FILE = path.join(rootDir, "migrations", "0001_omnibazaar.sql");

const DATA_FILE = process.env.VERCEL
  ? path.join("/tmp", "swiftbazaar_db.json")
  : path.join(rootDir, "data/swiftbazaar_db.json");

const SESSION_SECRET_FILE = process.env.VERCEL
  ? path.join("/tmp", ".session_secret")
  : path.join(rootDir, "data/.session_secret");

// Generate a durable local-only secret; deployed runtimes must configure one explicitly.
if (!process.env.SESSION_SECRET && !process.env.VERCEL) {
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(SESSION_SECRET_FILE, "utf-8").trim();
      if (saved.length >= 32) {
        process.env.SESSION_SECRET = saved;
      }
    }
    if (!process.env.SESSION_SECRET) {
      const generated = crypto.randomBytes(32).toString("hex");
      const dir = path.dirname(SESSION_SECRET_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: "utf-8", mode: 0o600 });
      process.env.SESSION_SECRET = generated;
    }
  } catch (error) {
    console.error("Could not create a persistent local session secret:", error);
  }
}

marketplaceDb.setFileAdapter({
  read: () => (fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, "utf-8") : null),
  write: (json: string) => {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, json, "utf-8");
  },
});

// In Node the local SQLite file stands in for Cloudflare D1: same schema, same SQL.
{
  const sqlitePath =
    process.env.SQLITE_PATH ||
    (process.env.VERCEL
      ? path.join("/tmp", "omnibazaar.sqlite")
      : path.join(rootDir, "data/omnibazaar.sqlite"));
  try {
    registerLocalDatabase(openLocalSqliteDatabase(sqlitePath, SCHEMA_FILE));
  } catch (error) {
    console.error(
      "Could not open the local SQLite database; using the JSON snapshot file instead:",
      error
    );
  }
}

export function createApp() {
  const app = express();
  // Trust Cloudflare & reverse-proxy headers (X-Forwarded-Proto, CF-Connecting-IP)
  app.set("trust proxy", true);
  app.use(express.json({ limit: "10mb" }));

  // D1 migration SQL exporter (Owner Admin verified via handleApiRequest before streaming file)
  app.get("/api/export-schema-sql", async (req, res) => {
    const headers: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === "string") headers[k] = v;
    }
    const authResult = await handleApiRequest({
      method: "GET",
      pathname: "/api/export-schema-sql",
      searchParams: new URLSearchParams(),
      headers,
      body: undefined,
    });
    if (authResult.status !== 200) {
      return res.status(authResult.status).json(authResult.body);
    }

    if (fs.existsSync(SCHEMA_FILE)) {
      res.setHeader("Content-Type", "application/sql");
      res.setHeader("Content-Disposition", 'attachment; filename="omnibazaar-d1-schema.sql"');
      return fs.createReadStream(SCHEMA_FILE).pipe(res);
    }
    return res.status(404).json({ error: "Schema file not found." });
  });

  // Delegate all /api/* routes to unified Web-Standard handleApiRequest
  app.all("/api/*", async (req, res) => {
    try {
      const url = new URL(req.originalUrl, `${req.protocol || "http"}://${req.get("host") || "localhost"}`);
      const headers: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === "string") headers[k] = v;
      }

      const result = await handleApiRequest({
        method: req.method,
        pathname: url.pathname,
        searchParams: url.searchParams,
        headers,
        body: req.body,
        onBroadcast: (msg) => {
          realtimeBroadcaster.broadcast(msg);
        },
      });

      await marketplaceDb.flushPendingSave();

      if (result.headers) {
        for (const [k, v] of Object.entries(result.headers)) {
          res.setHeader(k, v);
        }
      }
      return res.status(result.status).json(result.body);
    } catch (err) {
      console.error("API handler error:", err);
      return res.status(500).json({ error: "Internal server error." });
    }
  });

  // Google Search SEO Routes
  app.get("/robots.txt", (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /owner-panel\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get("/sitemap.xml", (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const today = new Date().toISOString().split("T")[0];
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
  });

  return app;
}
