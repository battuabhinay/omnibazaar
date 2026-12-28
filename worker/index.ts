import { onRequest } from "../functions/api/[[path]].ts";
import { REALTIME_HUB_INSTANCE } from "../src/server/realtimePublisher.ts";
import type { RuntimeEnv } from "../src/server/runtimeEnv.ts";
import { RealtimeHub } from "./realtimeHub.ts";

// The Durable Object class must be exported from the Worker entrypoint.
export { RealtimeHub };

interface HubStub {
  fetch(request: Request): Promise<Response>;
}

interface HubNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): HubStub;
}

function getHubNamespace(env: RuntimeEnv): HubNamespaceLike | null {
  const candidate = env.REALTIME_HUB;
  if (!candidate || typeof candidate !== "object") return null;
  const namespace = candidate as Partial<HubNamespaceLike>;
  if (typeof namespace.idFromName !== "function" || typeof namespace.get !== "function") return null;
  return namespace as HubNamespaceLike;
}

export default {
  async fetch(request: Request, env: RuntimeEnv): Promise<Response> {
    const url = new URL(request.url);

    // Browser WebSockets terminate at the RealtimeHub Durable Object.
    if (url.pathname === "/ws") {
      const hub = getHubNamespace(env);
      if (!hub) {
        return new Response("Realtime hub is not configured for this Worker.", { status: 503 });
      }
      const stub = hub.get(hub.idFromName(REALTIME_HUB_INSTANCE));
      return stub.fetch(request);
    }

    return onRequest({ request, env });
  },
};
