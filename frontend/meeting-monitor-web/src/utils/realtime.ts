import { runtimeConfig } from "./runtimeConfig";

export type EventHandler<T> = (payload: T) => void;

type Listener = (payload: unknown) => void;

class TinyBus {
  private map = new Map<string, Map<EventHandler<unknown>, Listener>>();

  on<T>(type: string, handler: EventHandler<T>) {
    const listeners = this.map.get(type) ?? new Map<EventHandler<unknown>, Listener>();
    if (!this.map.has(type)) {
      this.map.set(type, listeners);
    }
    const wrapped: Listener = (payload) => handler(payload as T);
    listeners.set(handler as EventHandler<unknown>, wrapped);
    return () => this.off(type, handler);
  }

  off<T>(type: string, handler: EventHandler<T>) {
    const listeners = this.map.get(type);
    if (!listeners) return;
    const wrapped = listeners.get(handler as EventHandler<unknown>);
    if (wrapped) {
      listeners.delete(handler as EventHandler<unknown>);
    }
  }

  emit<T>(type: string, payload: T) {
    const listeners = this.map.get(type);
    if (!listeners) return;
    for (const listener of listeners.values()) {
      listener(payload);
    }
  }
}

export const bus = new TinyBus();

export type SentimentEvent = {
  meetingId: string;
  ts: number;
  score: number;
};

export const EVT_SENTIMENT = "EVT_SENTIMENT";

/** ---------- Local simulators (no backend) ---------- */

export function startLocalSentimentSim(meetingId: string) {
  let score = (Math.random() - 0.5) * 0.6;
  let alive = true;

  const tick = () => {
    if (!alive) return;

    const drift = (Math.random() - 0.5) * 0.25;
    const gravity = -score * 0.05;
    score = clamp(score + drift + gravity, -1, 1);

    bus.emit<SentimentEvent>(EVT_SENTIMENT, {
      meetingId,
      ts: Date.now(),
      score,
    });
  };

  const handle = window.setInterval(tick, 900);

  return () => {
    alive = false;
    window.clearInterval(handle);
  };
}

/** ---------- WS placeholder (reads runtime config) ---------- */

export function startWsSentiment(meetingId: string) {
  void meetingId;
  const rc = runtimeConfig();
  if (!rc.REALTIME_URL) {
    return () => {};
  }

  return () => {};
}

function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}
