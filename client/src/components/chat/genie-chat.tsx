"use client";
import { useChat } from "@ai-sdk/react";
import { useEffect, useRef, useState } from "react";
import { stopSpeaking } from "@/lib/ai/voice";
import { clearPrefill, getChat, resumeChat, useGenie } from "@/stores/genie";
import type { Me } from "@/types/api";
import { Composer } from "./composer";
import { GenieIntro } from "./genie-intro";
import { MessageList } from "./message-list";

const LAYOUT = {
  page: { log: "py-4", column: "mx-auto max-w-chat", foot: "py-3" },
  panel: { log: "px-5 py-4", column: "", foot: "px-5 py-3" },
};

/** The conversation and its composer. Panel and page share one Chat from stores/genie, so messages carry over. */
export function GenieChat({ me, variant }: { me: Me | null; variant: keyof typeof LAYOUT }) {
  const { prefill } = useGenie();
  const { messages, sendMessage, status, error, stop } = useChat({ chat: getChat() });
  const [draft, setDraft] = useState("");
  // The checkout card's phone comes from the profile, never from tool output (the model never sees it).
  const [savedPhone, setPhone] = useState<string | null>();
  const phone = savedPhone === undefined ? (me?.profile.phone ?? null) : savedPhone;
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const l = LAYOUT[variant];

  useEffect(() => {
    if (me) resumeChat(); // once per sign-in; a no-op after the first call
  }, [me]);

  useEffect(() => {
    if (!prefill) return;
    setDraft(prefill);
    clearPrefill();
    input.current?.focus();
  }, [prefill]);

  useEffect(() => {
    end.current?.scrollIntoView({
      block: "end",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [messages, error]);

  function send(text: string) {
    const t = text.trim();
    if (!t || busy || !me) return;
    stopSpeaking();
    sendMessage({ text: t });
    setDraft("");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="log" aria-live="polite" aria-label="Conversation" className={`min-h-0 flex-1 overflow-y-auto ${l.log}`}>
        <div className={`flex flex-col gap-5 ${l.column}`}>
          {messages.length === 0 && <GenieIntro me={me} sideDetails={variant === "page"} />}
          <MessageList
            messages={messages}
            busy={busy}
            submitted={status === "submitted"}
            error={error}
            city={me?.profile.city ?? ""}
            phone={phone}
            onPhone={setPhone}
            onSend={send}
            onEdit={() => input.current?.focus()}
          />
          <div ref={end} />
        </div>
      </div>
      {me && (
        <div className={l.foot}>
          <div className={l.column}>
            <Composer draft={draft} onDraft={setDraft} onSend={send} onStop={stop} busy={busy} inputRef={input} />
          </div>
        </div>
      )}
    </div>
  );
}
