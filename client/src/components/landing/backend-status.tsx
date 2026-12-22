"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api/client";

// One warm-up loop per page load, shared by every indicator. /ready also wakes the database.
let warmup: Promise<void> | null = null;
function warmBackend(): Promise<void> {
  warmup ??= (async () => {
    for (;;) {
      try {
        await apiFetch("/api/health/ready", { cache: "no-store" });
        return;
      } catch {
        // Free hosts take about a minute to wake; keep knocking until the server answers.
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  })();
  return warmup;
}

export function BackendStatus() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    warmBackend().then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);

  return (
    <span
      role="status"
      aria-live="polite"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        marginTop: 4,
        padding: "2px 10px",
        borderRadius: 999,
        background: "#fff",
        color: "#333",
        fontFamily: "system-ui, sans-serif",
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: 0,
        textTransform: "none",
        lineHeight: 1.6,
        whiteSpace: "nowrap",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.12)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: ready ? "#22a447" : "#d4a017",
          transition: "background 0.3s",
        }}
      />
      {ready ? "Backend ready" : "Starting backend…"}
    </span>
  );
}
