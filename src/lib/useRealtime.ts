import { useEffect, useRef, useState, useCallback } from "react";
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

export function useRealtime(handlers: {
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
}) {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const failedAttemptsRef = useRef(0);
  const disposedRef = useRef(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const startPollingFallback = useCallback(() => {
    if (pollIntervalRef.current) return;
    setIsConnected(true);
    pollIntervalRef.current = setInterval(() => {
      handlersRef.current.onPollSync?.();
    }, 10000);
  }, []);

  const connect = useCallback(async () => {
    if (disposedRef.current) return;

    try {
      const statusRes = await fetch("/api/realtime/status");
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        if (statusData?.mode === "polling" || statusData?.wsConnected === false) {
          startPollingFallback();
          return;
        }
      }
    } catch {
      // Proceed to WebSocket attempt or fallback
    }

    if (disposedRef.current) return;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        failedAttemptsRef.current = 0;
        setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const message: RealtimeMessage = JSON.parse(event.data);
          const h = handlersRef.current;

          switch (message.type) {
            case "order:created":
              if (message.data?.order) {
                playNotificationChime("order");
                h.onOrderCreated?.(message.data.order);
              }
              break;
            case "order:updated":
              if (message.data?.order) {
                if (message.data.order.status === "Delivered") {
                  playNotificationChime("success");
                }
                h.onOrderUpdated?.(message.data.order);
              }
              break;
            case "stock:updated":
              if (message.data) {
                h.onStockUpdated?.(message.data);
              }
              break;
            case "store:status":
              if (message.data) {
                h.onStoreStatus?.(message.data);
              }
              break;
            case "penalty:created":
              if (message.data?.penalty) {
                h.onPenaltyCreated?.(message.data.penalty);
              }
              break;
            case "penalty:updated":
              if (message.data?.penalty) {
                h.onPenaltyUpdated?.(message.data.penalty);
              }
              break;
            case "complaint:updated":
              if (message.data?.complaint) {
                h.onComplaintUpdated?.(message.data.complaint);
              }
              break;
            case "storefront:updated":
              if (message.data) {
                h.onStorefrontUpdated?.(message.data);
              }
              break;
            case "catalog:updated":
              h.onCatalogUpdated?.();
              break;
            case "metrics:updated":
              if (message.data) {
                h.onMetricsUpdated?.(message.data);
              }
              break;
          }
        } catch (e) {
          console.warn("Failed to parse websocket message:", e);
        }
      };

      ws.onclose = () => {
        if (disposedRef.current) return;
        failedAttemptsRef.current += 1;
        if (failedAttemptsRef.current >= 2) {
          startPollingFallback();
          return;
        }
        setIsConnected(false);
        reconnectTimeoutRef.current = setTimeout(() => {
          void connect();
        }, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      startPollingFallback();
    }
  }, [startPollingFallback]);

  useEffect(() => {
    disposedRef.current = false;
    void connect();

    return () => {
      disposedRef.current = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [connect]);

  return { isConnected };
}
