import { useEffect, useState } from "react";

type Props = {
  brief: string;
  autoDelayMs?: number;
};

export default function LateJoinerBanner({ brief, autoDelayMs = 3000 }: Props) {
  const [open, setOpen] = useState(false);


  useEffect(() => {
    const t = setTimeout(() => setOpen(true), autoDelayMs);
    return () => clearTimeout(t);
  }, [autoDelayMs]);

  if (!open) {
    return (
      <div style={{ margin: "6px 0 10px 0" }}>
        <button
          onClick={() => setOpen(true)}
          title="Show the late-joiner brief right now"
          className="mm-button mm-button--ghost mm-button--sm"
        >
          Show Late-Joiner Brief (demo)
        </button>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        border: "1px solid #c7d2fe",
        background: "#eef2ff",
        color: "#1e3a8a",
        padding: "10px 12px",
        borderRadius: 10,
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        marginBottom: 12,
      }}
    >
      <div style={{ fontWeight: 700, marginTop: 2 }}>Late-Joiner Brief</div>
      <div style={{ lineHeight: 1.5, flex: 1 }}>{brief || "No brief available."}</div>
      <button
        onClick={() => setOpen(false)}
        title="Dismiss"
        className="mm-button mm-button--ghost mm-button--sm"
      >
        Dismiss
      </button>
    </div>
  );
}
