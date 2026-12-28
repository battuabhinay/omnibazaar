import { useEffect, useRef, useState } from "react";
import type { Order, SupplierPenalty, CustomerComplaint, StorefrontConfig } from "../types/marketplace";

export interface RealtimeMessage {
  type: string;
  data?: any;
  timestamp?: number;
}

// Web Audio API synthesized notification chimes (zero external audio dependency)
export function playNotificationChime(type: "order" | "success" | "alert" = "order") {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    if (type === "order") {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(493.88, ctx.currentTime);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.15);
      osc2.start(ctx.currentTime + 0.12);
      osc2.stop(ctx.currentTime + 0.4);
    } else if (type === "success") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // AudioContext blocked or not allowed until user interaction
  }
}

interface RealtimeHandlers {
  onOrderCreated?: (order: Order) => void;
  onOrderUpdated?: (order: Order) => void;
  onStockUpdated?: (data: { productId: string; availableStock: number; isActive: boolean }) => void;
  onStoreStatus?: (data: { supplierId: string; isOpen: boolean }) => void;
  onPenaltyCreated?: (penalty: SupplierPenalty) => void;
  onPenaltyUpdated?: (penalty: SupplierPenalty) => void;
  onComplaintUpdated?: (complaint: CustomerComplaint) => void;
  onStorefrontUpdated?: (storefront: StorefrontConfig) => void;
  onCatalogUpdated?: () => void;
  onMetricsUpdated?: (metrics: any) => void;
  onPollSync?: () => void;
}

interface RealtimeConfig {
  mode: "websocket" | "polling";
  channel?: string;
}

const POLL_INTERVAL_MS = 8000;
const RECONNECT_DELAY_MS = 2500;
const MAX_RECONNECT_ATTEMPTS = 3;

function dispatchRealtimeEvent(handlers: RealtimeHandlers, type: string, data: any) {
  switch (type) {
    case "order:created":
      if (data?.order) {
        playNotificationChime("order");
        handlers.onOrderCreated?.(data.order);
      }
      break;
    case "order:updated":
      if (data?.order) {
        if (data.order.status === "Delivered") {
          playNotificationChime("success");
        }
        handlers.onOrderUpdated?.(data.order);
      }
      break;
    case "stock:updated":
      if (data) handlers.onStockUpdated?.(data);
      break;
    case "store:status":
      if (data) handlers.onStoreStatus?.(data);
      break;
    case "penalty:created":
      if (data?.penalty) handlers.onPenaltyCreated?.(data.penalty);
      break;
    case "penalty:updated":
      if (data?.penalty) handlers.onPenaltyUpdated?.(data.penalty);
      break;
    case "complaint:updated":
      if (data?.complaint) handlers.onComplaintUpdated?.(data.complaint);
      break;
    case "storefront:updated":
      if (data) handlers.onStorefrontUpdated?.(data);
      break;
    case "catalog:updated":
      handlers.onCatalogUpdated?.();
      break;
    case "metrics:updated":
      if (data) handlers.onMetricsUpdated?.(data);
      break;
  }
}

export function useRealtime(handlers: RealtimeHandlers) {
  const [isConnected, setIsConnected] = useState(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let disposed = false;
    let socket: WebSocket | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let attempts = 0;

    const stopHeartbeat = () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };

    const startPolling = () => {
      if (pollTimer || disposed) return;
      setIsConnected(true);
      pollTimer = setInterval(() => {
        handlersRef.current.onPollSync?.();
      }, POLL_INTERVAL_MS);
    };

    const scheduleReconnect = (reconnect: () => void) => {
      if (disposed) return;
      attempts += 1;
      if (attempts >= MAX_RECONNECT_ATTEMPTS) {
        startPolling();
        return;
      }
      reconnectTimer = setTimeout(reconnect, RECONNECT_DELAY_MS);
    };

    const connectLocalWebSocket = () => {
      if (disposed) return;
      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        socket = ws;

        ws.onopen = () => {
          attempts = 0;
          setIsConnected(true);
        };

        ws.onmessage = (event) => {
          try {
            const message: RealtimeMessage = JSON.parse(event.data);
            dispatchRealtimeEvent(handlersRef.current, message.type, message.data);
          } catch (e) {
            console.warn("Failed to parse websocket message:", e);
          }
        };

        ws.onclose = () => {
          if (disposed) return;
          setIsConnected(false);
          scheduleReconnect(connectLocalWebSocket);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        startPolling();
      }
    };

    const bootstrap = async () => {
      try {
        const res = await fetch("/api/realtime/config");
        if (res.ok) {
          const cfg = (await res.json()) as RealtimeConfig;
          if (cfg.mode === "websocket") {
            connectLocalWebSocket();
            return;
          }
          startPolling();
          return;
        }
      } catch {
        // Fall through to local socket attempt
      }
      connectLocalWebSocket();
    };

    void bootstrap();

    return () => {
      disposed = true;
      stopHeartbeat();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (socket) {
        try {
          socket.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return { isConnected };
}
