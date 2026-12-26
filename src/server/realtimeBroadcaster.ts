import { WebSocketServer, WebSocket } from "ws";

export type RealtimeEvent =
  | { type: "order:created"; data: any }
  | { type: "order:updated"; data: any }
  | { type: "rider:location"; data: { orderId: string; lat: number; lng: number; progress: number } }
  | { type: "stock:updated"; data: { productId: string; availableStock: number; isActive: boolean } }
  | { type: "store:status"; data: { supplierId: string; isOpen: boolean } }
  | { type: "penalty:created"; data: any }
  | { type: "penalty:updated"; data: any }
  | { type: "complaint:updated"; data: any }
  | { type: "metrics:updated"; data: any }
  | { type: "storefront:updated"; data: any }
  | { type: "catalog:updated"; data: any }
  | { type: "ping"; timestamp: number };

class RealtimeBroadcaster {
  private wss: WebSocketServer | null = null;

  public init(server: any) {
    this.wss = new WebSocketServer({ server, path: "/ws" });

    this.wss.on("connection", (ws: WebSocket) => {
      // Send initial welcome & connection confirmation
      ws.send(JSON.stringify({ type: "connection:ready", timestamp: Date.now() }));

      ws.on("message", (message: string) => {
        try {
          const parsed = JSON.parse(message.toString());
          if (parsed.type === "ping") {
            ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
          }
        } catch {
          // ignore non-json messages
        }
      });
    });

    console.log("⚡ Omnibazaar Real-Time WebSocket Server initialized at /ws");
  }

  public broadcast(event: RealtimeEvent) {
    if (!this.wss) return;
    const payload = JSON.stringify(event);
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }

  public getConnectedClientsCount(): number {
    return this.wss ? this.wss.clients.size : 0;
  }
}

export const realtimeBroadcaster = new RealtimeBroadcaster();
