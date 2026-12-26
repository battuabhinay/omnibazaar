import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createApp } from "./src/server/createApp.ts";
import { marketplaceDb } from "./src/server/marketplaceDb.ts";
import { realtimeBroadcaster } from "./src/server/realtimeBroadcaster.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

async function startServer() {
  const app = createApp();
  const server = http.createServer(app);

  // Initialize Real-Time WebSocket Server on the same HTTP server
  realtimeBroadcaster.init(server);

  // Dev-only direct source ZIP download (no UI inside the app; never deployed to Cloudflare Pages)
  if (!isProd) {
    app.get("/__export/:token/omnibazaar-cloudflare-supabase.zip", (req, res) => {
      const zipPath = "/tmp/omnibazaar-source.zip";
      const tokenPath = "/tmp/.zip_token";
      if (!fs.existsSync(zipPath) || !fs.existsSync(tokenPath)) {
        return res.status(404).send("Archive not available.");
      }
      const expected = fs.readFileSync(tokenPath, "utf-8").trim();
      const provided = String(req.params.token || "").trim();
      if (
        !expected ||
        expected.length !== provided.length ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
      ) {
        return res.status(403).send("Access Denied.");
      }
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="omnibazaar-cloudflare-supabase.zip"');
      res.setHeader("Cache-Control", "no-store");
      return fs.createReadStream(zipPath).pipe(res);
    });
  }

  // --- Vite Dev Middleware / Production Static Serving ---
  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`⚡ Omnibazaar Quick-Commerce Server with WebSockets listening on http://localhost:${PORT}`);
    void marketplaceDb.ensureHydrated();
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
