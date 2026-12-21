"use client";
import { useEffect, useState } from "react";
import { subscribe } from "@/lib/api/client";
import { isFinal } from "@/lib/utils/format";
import type { Order } from "@/types/api";

/** Keeps an order current from its SSE stream (G3) until it is delivered or cancelled. */
export function useLiveOrder(initial: Order | null, id: string) {
  const [order, setOrder] = useState(initial);
  const done = initial ? isFinal(initial.status) : false;
  useEffect(() => {
    if (done) return;
    return subscribe(`/api/orders/${encodeURIComponent(id)}/events`, (event, data) => {
      if (event === "order") setOrder(JSON.parse(data) as Order);
    });
  }, [id, done]);
  return order;
}
