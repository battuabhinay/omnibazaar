import { REALTIME_CHANNEL } from "../src/server/realtimePublisher.ts";

/**
 * RealtimeHub is a Durable Object that owns the `/ws` WebSockets for the whole app.
 * API isolates post events to `/publish`; the hub forwards each one to every
 * connected browser (including ones connected to a different Worker isolate).
 */

interface DurableObjectStateLike {
  acceptWebSocket(socket: WebSocket): void;
  getWebSockets(): WebSocket[];
}

/** Workerd provides WebSocketPair; @cloudflare/workers-types is not installed here. */
declare const WebSocketPair: {
  new (): { 0: WebSocket; 1: WebSocket };
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export class RealtimeHub {
  constructor(private readonly state: DurableObjectStateLike) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const upgrade = (request.headers.get("Upgrade") || "").toLowerCase();

    if (upgrade === "websocket") {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.state.acceptWebSocket(server);
      server.send(JSON.stringify({ type: "connection:ready", timestamp: Date.now() }));
      return new Response(null, { status: 101, webSocket: client } as ResponseInit);
    }

    if (url.pathname === "/publish" && request.method === "POST") {
      let message: unknown;
      try {
        message = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid realtime payload." }, 400);
      }
      this.broadcast(message);
      return jsonResponse({ delivered: this.state.getWebSockets().length });
    }

    if (url.pathname === "/stats") {
      return jsonResponse({
        channel: REALTIME_CHANNEL,
        clients: this.state.getWebSockets().length,
      });
    }

    return jsonResponse({ error: "Realtime hub route not found." }, 404);
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== "string") return;
    try {
      const parsed = JSON.parse(message) as { type?: string };
      if (parsed?.type === "ping") {
        socket.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
      }
    } catch {
      // Ignore non-JSON frames.
    }
  }

  webSocketClose(socket: WebSocket): void {
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }

  webSocketError(socket: WebSocket): void {
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }

  private broadcast(message: unknown): void {
    const payload = JSON.stringify(message);
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(payload);
      } catch {
        // Socket is closing; drop the frame.
      }
    }
  }
}
