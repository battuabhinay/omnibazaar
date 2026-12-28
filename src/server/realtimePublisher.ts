import { readEnv, type RuntimeEnv } from "./runtimeEnv.ts";

export const REALTIME_CHANNEL = "omnibazaar";
export const REALTIME_HUB_INSTANCE = "global";

interface DurableObjectStubLike {
  fetch(input: string, init?: { method?: string; body?: string; headers?: Record<string, string> }): Promise<unknown>;
}

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

function getHubNamespace(env?: RuntimeEnv): DurableObjectNamespaceLike | null {
  const candidate = env ? env.REALTIME_HUB : undefined;
  if (!candidate || typeof candidate !== "object") return null;
  const namespace = candidate as Partial<DurableObjectNamespaceLike>;
  if (typeof namespace.idFromName !== "function" || typeof namespace.get !== "function") return null;
  return namespace as DurableObjectNamespaceLike;
}

export function hasRealtimeHub(env?: RuntimeEnv): boolean {
  return Boolean(getHubNamespace(env));
}

export interface RealtimeSettings {
  mode: "websocket" | "polling";
  channel: string;
}

/**
 * The browser connects a WebSocket straight to `/ws`. On Cloudflare that socket is
 * answered by the RealtimeHub Durable Object; in Node it is the `ws` server in
 * server.ts. Polling is only used when neither is reachable.
 */
export function getRealtimeSettings(env?: RuntimeEnv): RealtimeSettings {
  const isEdge = Boolean(env?.CF_PAGES) || Boolean(readEnv("VERCEL", env));
  const webSocketAvailable = hasRealtimeHub(env) || !isEdge;
  return {
    mode: webSocketAvailable ? "websocket" : "polling",
    channel: REALTIME_CHANNEL,
  };
}

export interface RealtimeBroadcast {
  type: string;
  data?: unknown;
}

/**
 * Fans an event out to every connected browser. On Cloudflare this posts to the
 * RealtimeHub Durable Object so all isolates share one set of sockets; in Node the
 * express WebSocket server is fed directly through `onBroadcast`.
 */
export async function publishRealtimeEvent(
  env: RuntimeEnv | undefined,
  message: RealtimeBroadcast
): Promise<void> {
  const hub = getHubNamespace(env);
  if (!hub) return;
  try {
    const stub = hub.get(hub.idFromName(REALTIME_HUB_INSTANCE));
    await stub.fetch("https://realtime-hub/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (error) {
    // Realtime delivery is best effort; clients keep a polling fallback.
    console.warn("Realtime broadcast failed:", error);
  }
}
