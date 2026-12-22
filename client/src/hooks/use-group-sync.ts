"use client";
import { useEffect } from "react";
import { currentGroup, loadGroup } from "@/stores/group";
import type { Me } from "@/types/api";
/** Loads the owner's group view, then polls every 4 s while the tab is visible and the cart is shared. */
export function useGroupSync(me: Me | null | undefined) {
  useEffect(() => {
    if (!me) return;
    loadGroup();
    const t = setInterval(() => {
      const g = currentGroup();
      // shortcut: 4 s polling, no push; switch to SSE if groups get large or latency matters
      if (document.visibilityState === "visible" && g && (g.link_active || g.members.length > 1)) loadGroup();
    }, 4000);
    return () => clearInterval(t);
  }, [me]);
}
