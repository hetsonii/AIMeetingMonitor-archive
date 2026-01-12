import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { ToastMsg } from "./toastBus";
import { subscribeToasts } from "./toastBus";

export function ToastHost() {
  const [list, setList] = useState<ToastMsg[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    const unsubscribe = subscribeToasts((message) => {
      setList((prev) => {
        const filtered = prev.filter((item) => item.id !== message.id);
        const next = [...filtered, message];
        return next.slice(-5);
      });

      const existing = timers.get(message.id);
      if (existing) {
        window.clearTimeout(existing);
      }

      const timeoutHandle = window.setTimeout(() => {
        setList((prev) => prev.filter((item) => item.id !== message.id));
        timers.delete(message.id);
      }, 4000);

      timers.set(message.id, timeoutHandle);
    });

    return () => {
      unsubscribe();
      for (const handle of timers.values()) {
        window.clearTimeout(handle);
      }
      timers.clear();
    };
  }, []);

  if (list.length === 0) {
    return null;
  }

  return (
    <div style={wrap}>
      {list.map((message) => (
        <div key={message.id} style={{ ...item, ...byLevel(message.level) }}>
          {message.text}
        </div>
      ))}
    </div>
  );
}

const wrap: CSSProperties = {
  position: "fixed",
  right: 16,
  bottom: 16,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  zIndex: 60,
};

const item: CSSProperties = {
  background: "#111827",
  color: "white",
  padding: "8px 12px",
  borderRadius: 8,
  boxShadow: "0 6px 20px rgba(0,0,0,0.2)",
  maxWidth: 360,
  fontSize: 14,
};

function byLevel(level?: ToastMsg["level"]): CSSProperties {
  if (level === "warn") return { background: "#92400e" };
  if (level === "error") return { background: "#991b1b" };
  return {};
}
