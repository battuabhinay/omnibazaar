import type { IncomingMessage, ServerResponse } from "http";
import { createApp } from "../src/server/createApp.ts";
import { marketplaceDb } from "../src/server/marketplaceDb.ts";

const app = createApp();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await marketplaceDb.ensureHydrated();

  await new Promise<void>((resolve) => {
    res.on("finish", resolve);
    res.on("close", resolve);
    app(req as any, res as any);
  });

  await marketplaceDb.flushSupabaseSync();
}
