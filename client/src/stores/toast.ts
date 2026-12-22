import { useSyncExternalStore } from "react";

export type Toast = { id: number; text: string; tone: "info" | "error" };

let toasts: Toast[] = [];
let next = 0;
const NONE: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Short notice that hides itself after 4 s. */
export function toast(text: string, tone: Toast["tone"] = "info") {
  const id = ++next;
  toasts = [...toasts, { id, text, tone }];
  emit();
  setTimeout(() => dismissToast(id), 4000);
}

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts, () => NONE);
