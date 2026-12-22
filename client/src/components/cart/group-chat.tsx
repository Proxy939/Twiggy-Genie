"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { InlineAlert } from "@/components/ui/alert";
import { SparkIcon } from "@/components/ui/icons";
import { btn, field } from "@/components/ui/styles";
import { getGroupMessages, postGroupMessage } from "@/lib/api/client";
import type { GroupChat as Chat } from "@/types/api";

const MAX = 500;
// Same rule as the server: "@genie" as a word, not inside an email address.
const MENTION = /(?<![\w@])@genie\b/i;
const newest = (c: Chat) => c.messages.at(-1)?.id ?? 0;
const time = (d: string) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** Chat between the owner and the people who joined a group cart. Read-only once the order is placed. */
export function GroupChat({ cartId }: { cartId: string }) {
  const [chat, setChat] = useState<Chat | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const readOnly = chat?.read_only ?? false;
  const count = chat?.messages.length ?? 0;

  useEffect(() => {
    let live = true;
    const load = () =>
      getGroupMessages(cartId).then(
        (c) => {
          if (!live) return;
          setLoadError(false);
          // A GET that left before a send may come back older than the send's answer.
          setChat((prev) => (prev && newest(prev) > newest(c) ? prev : c));
        },
        () => live && setLoadError(true),
      );
    load();
    if (readOnly) return () => void (live = false);
    // shortcut: 4 s polling, no push; switch to SSE if groups get large or latency matters
    const t = setInterval(() => document.visibilityState === "visible" && load(), 4000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [cartId, readOnly]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setAsking(MENTION.test(body));
    setError("");
    try {
      const c = await postGroupMessage(cartId, body);
      setChat(c);
      setText("");
      setError(c.genie_error ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your message. Try again.");
    } finally {
      setSending(false);
      setAsking(false);
    }
  }

  return (
    <section aria-label="Group chat" className="flex flex-col gap-3">
      <h3 className="text-body font-bold text-ink-900">Group chat</h3>
      {!chat ? (
        loadError ? (
          <InlineAlert tone="error">Couldn&apos;t load the chat. It retries every few seconds.</InlineAlert>
        ) : (
          <p className="text-meta text-ink-600">Loading messages…</p>
        )
      ) : (
        <ol ref={listRef} aria-live="polite" aria-label="Messages" className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {chat.messages.length === 0 && (
            <li className="text-meta text-ink-600">No messages yet. Tell the group what you&apos;d like to order.</li>
          )}
          {chat.messages.map((m) => (
            <li
              key={m.id}
              className={`rounded-thumb px-3 py-2 text-meta ${m.genie ? "bg-warn-50" : m.mine ? "bg-sky-50" : "bg-surface-50"}`}
            >
              <p className="flex items-center gap-1.5 font-bold text-ink-900">
                {m.genie && <SparkIcon width={14} height={14} className="text-saffron-500" />}
<span>{m.genie ? "Genie" : m.mine ? "You" : m.sender_name}</span>
                <span className="font-normal tabular-nums text-ink-600">{time(m.created_at)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words text-ink-900">{m.body}</p>
            </li>
          ))}
        </ol>
      )}
      {asking && (
        <p role="status" className="flex items-center gap-1.5 text-meta text-ink-600">
          <SparkIcon width={14} height={14} className="text-saffron-500" />
          Genie is thinking…
        </p>
      )}
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {readOnly ? (
        <p className="text-meta text-ink-600">The order was placed. The chat is read-only.</p>
      ) : (
        chat && (
          <form onSubmit={send} className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label="Message the group"
                maxLength={MAX}
                placeholder="Message the group"
                className={field}
              />
              <button type="submit" disabled={!text.trim() || sending} aria-busy={sending} className={`${btn} shrink-0`}>
                Send
              </button>
            </div>
            <p className="flex justify-between gap-3 text-meta text-ink-600">
              <span>Type @genie to ask Genie for ideas.</span>
              {text.length >= MAX - 100 && <span className="tabular-nums">{text.length}/{MAX}</span>}
            </p>
          </form>
        )
      )}
    </section>
  );
}
