"use client";
import { useRef, useState } from "react";
import { popoverPanel } from "@/components/ui/styles";
import { useDismiss } from "@/hooks/use-dismiss";
import { listChats } from "@/lib/api/client";
import { getChat, openChat } from "@/stores/genie";
import { toast } from "@/stores/toast";
import type { ChatSummary } from "@/types/api";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

/** "Past chats" button and popover: the user's stored chats, newest first; picking one reopens it. */
export function PastChats({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<ChatSummary[] | "error" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  function load() {
    setChats(null);
    listChats().then(setChats, () => setChats("error"));
  }

  function pick(id: string) {
    setOpen(false);
    if (id !== getChat().id) openChat(id).catch(() => toast("Couldn't open that chat. Try again.", "error"));
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (!open) load();
          setOpen(!open);
        }}
        className={className}
      >
        Past chats
      </button>
      {open && (
        <nav aria-label="Past chats" className={`${popoverPanel} absolute right-0 top-full z-40 mt-2 flex max-h-96 w-72 max-w-[calc(100vw-2rem)] flex-col overflow-y-auto p-1.5`}>
          {chats === null && <p className="px-3 py-2.5 text-meta text-ink-600">Loading…</p>}
          {chats === "error" && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <p className="text-meta text-ink-600">Couldn&apos;t load your chats.</p>
              <button type="button" onClick={load} className="text-meta font-bold text-ink-900 underline-offset-4 hover:underline">
                Try again
              </button>
            </div>
          )}
          {Array.isArray(chats) && chats.length === 0 && <p className="px-3 py-2.5 text-meta text-ink-600">No past chats yet.</p>}
          {Array.isArray(chats) &&
            chats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pick(c.id)}
                aria-current={c.id === getChat().id ? "true" : undefined}
                className="flex w-full flex-col items-start rounded-thumb px-3 py-2 text-left hover:bg-surface-100 aria-[current]:bg-surface-100"
              >
                <span className="w-full truncate text-body font-medium text-ink-900">{c.title}</span>
                <span className="text-meta text-ink-600">{when(c.last_message_at)}</span>
              </button>
            ))}
        </nav>
      )}
    </div>
  );
}
