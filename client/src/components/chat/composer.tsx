"use client";
import type { RefObject } from "react";
import { SendIcon, SparkIcon } from "@/components/ui/icons";
import { MicButton } from "@/components/voice/mic-button";

/** Message box with voice input, Send and Stop. The input id/label are what the smoke test types into. */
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
  return (
    <div className="flex flex-col gap-1.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend(draft);
        }}
        className="flex flex-wrap items-center gap-2 rounded-full border-2 border-ink-900 bg-white p-1.5 pl-4 shadow-btn transition-all focus-within:ring-2 focus-within:ring-sky-500"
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
        <MicButton onText={onSend} disabled={busy} />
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
      <p className="px-4 text-meta text-ink-600">Genie is an AI assistant. It asks before placing an order.</p>
    </div>
  );
}
