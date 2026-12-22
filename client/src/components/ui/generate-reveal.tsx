"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import type { GenerateOptions, GenerateRun } from "@/lib/transitions/ui-generation.js";

const STORAGE_PREFIX = "twiggy:reveal:";
const playedMemory = new Set<string>();

/** Returns whether a reveal key has already played in the current browser session. */
export function hasPlayedReveal(key: string): boolean {
  if (playedMemory.has(key)) return true;
  try {
    return window.sessionStorage.getItem(STORAGE_PREFIX + key) === "1";
  } catch {
    return false;
  }
}

/** Marks a reveal key as played for the rest of the current browser session. */
export function markPlayedReveal(key: string): void {
  playedMemory.add(key);
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + key, "1");
  } catch {
    // Ignore storage quota/privacy-mode errors; in-memory set still tracks this session.
  }
}

/**
 * Reusable transitions.dev UI-generation arrival reveal wrapper.
 * Measures the rendered child DOM, plays the dotted wireframe-to-UI reveal once per session
 * (by default, keyed by `onceKey` or current pathname), and cancels immediately on user input.
 */
export function GenerateReveal({
  children,
  className = "",
  variant = "generation",
  duration = 1250,
  delay = 0,
  reveal = "fade",
  fadeDuration = 420,
  revealAt = 720,
  triggerKey,
  once = true,
  onceKey,
}: {
  children: ReactNode;
  className?: string;
  variant?: GenerateOptions["variant"];
  duration?: number;
  delay?: number;
  reveal?: "scan" | "fade";
  fadeDuration?: number;
  revealAt?: number;
  triggerKey?: string | number;
  once?: boolean;
  onceKey?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const sessionKey = onceKey ?? pathname ?? "default";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (once && hasPlayedReveal(sessionKey)) return;

    let cancelled = false;
    let run: GenerateRun | null = null;

    const detach = () => {
      document.removeEventListener("pointerdown", stop, true);
      document.removeEventListener("keydown", stop, true);
    };
    const stop = () => {
      run?.cancel();
      detach();
    };

    (async () => {
      if (document.fonts?.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 500))]);
      }
      if (cancelled || !ref.current) return;
      if (once && hasPlayedReveal(sessionKey)) return;
      const rect = ref.current.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 40) return;

      const { generate } = await import("@/lib/transitions/ui-generation.js");
      if (cancelled || !ref.current) return;
      if (once && hasPlayedReveal(sessionKey)) return;
      if (once) markPlayedReveal(sessionKey);

      run = generate(ref.current, {
        variant,
        mode: "skeleton",
        duration,
        delay,
        reveal,
        fadeDuration,
        revealAt,
      });
      document.addEventListener("pointerdown", stop, true);
      document.addEventListener("keydown", stop, true);
      run.finished.then(detach);
    })();

    return () => {
      cancelled = true;
      detach();
      run?.cancel();
    };
  }, [variant, duration, delay, reveal, fadeDuration, revealAt, triggerKey, once, sessionKey]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
