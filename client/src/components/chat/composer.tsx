"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { hasPlayedReveal, markPlayedReveal } from "@/components/ui/generate-reveal";
import { SendIcon, SparkIcon } from "@/components/ui/icons";
import { MicButton } from "@/components/voice/mic-button";
import { ReasoningToggle } from "./reasoning-toggle";
import type { GenerateRun } from "@/lib/transitions/ui-generation.js";

/** Message box with voice input, Send, Stop, and official transitions.dev UI generation reveal. */
export function Composer({
  draft,
  onDraft,
  onSend,
  onStop,
  busy,
  inputRef,
}: {
  draft: string;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
  busy: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [micError, setMicError] = useState("");

  useEffect(() => {
    const box = formRef.current;
    if (!box) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (hasPlayedReveal("genie:composer")) return;

    let cancelled = false;
    let run: GenerateRun | null = null;
    const stop = () => {
      run?.cancel();
      detach();
    };
    const detach = () => {
      document.removeEventListener("pointerdown", stop, true);
      document.removeEventListener("keydown", stop, true);
    };

    (async () => {
      if (document.fonts?.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 600))]);
      }
      if (cancelled || !formRef.current || hasPlayedReveal("genie:composer")) return;
      const { generate } = await import("@/lib/transitions/ui-generation.js");
      if (cancelled || !formRef.current || hasPlayedReveal("genie:composer")) return;
      markPlayedReveal("genie:composer");
      run = generate(formRef.current, {
        mode: "skeleton",
        duration: 1600,
        reveal: "fade",
        fadeDuration: 475,
        revealAt: 930,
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
  }, []);

  return (
    <div className="flex flex-col gap-1.5">
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          onSend(draft);
        }}
        className="flex items-center gap-2 rounded-full border-2 border-ink-900 bg-white p-1.5 pl-4 shadow-btn transition-colors focus-within:ring-2 focus-within:ring-sky-500"
      >
        <SparkIcon width={17} height={17} className="hidden shrink-0 text-saffron-500 sm:block" />
        <label htmlFor="composer" className="sr-only">
          Message Genie
        </label>
        <input
          id="composer"
          ref={inputRef}
          data-autofocus // the Genie panel focuses the composer when it opens
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
          placeholder="Ask for a dish or cuisine…"
          autoComplete="off"
          // The form's focus-within border is the focus indicator.
          className="min-h-10 min-w-0 flex-1 bg-transparent text-body text-ink-900 placeholder:text-ink-500 focus-visible:outline-none!"
        />
        <MicButton onText={onSend} onError={setMicError} disabled={busy} />
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex min-h-10 items-center rounded-full bg-ink-900 px-4 text-meta font-semibold text-white hover:bg-ink-700"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-brand-500 px-4 text-meta font-bold text-ink-900 transition-all hover:bg-[#ff9a2e]"
          >
            <SendIcon width={15} height={15} />
            <span>Send</span>
          </button>
        )}
      </form>
      {micError && (
        <p role="alert" className="px-4 text-meta font-medium text-chilli-700">
          {micError}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4">
        <p className="text-meta text-ink-600">Genie is an AI assistant. It asks before placing an order.</p>
        <ReasoningToggle />
      </div>
    </div>
  );
}
