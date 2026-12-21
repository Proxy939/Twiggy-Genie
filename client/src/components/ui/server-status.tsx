"use client";

import { useEffect, useState } from "react";
import { API_URL, getHealth } from "@/lib/api/client";

type State = "checking" | "online" | "offline";

export function ServerStatus() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    getHealth()
      .then(() => setState("online"))
      .catch(() => setState("offline"));
  }, []);

  const label = { checking: "Checking server…", online: "Server online", offline: "Server unreachable" }[state];
  return (
    <p className="text-sm text-neutral-500" title={API_URL}>
      {label}
    </p>
  );
}
