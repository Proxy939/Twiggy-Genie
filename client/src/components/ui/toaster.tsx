"use client";
import { XIcon } from "@/components/ui/icons";
import { dismissToast, useToasts } from "@/stores/toast";

export function Toaster() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex animate-pop-in items-start gap-3 rounded-card border-2 border-ink-900 px-4 py-3 text-meta font-bold shadow-pop ${
            t.tone === "error" ? "bg-chilli-700 text-white" : "bg-ink-900 text-white"
          }`}
        >
          <p className="min-w-0 flex-1 py-0.5">{t.text}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismissToast(t.id)}
            className="-m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          >
            <XIcon width={14} height={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
