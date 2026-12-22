"use client";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { SparkIcon, XIcon } from "@/components/ui/icons";
import { closeGenie, useGenie } from "@/stores/genie";
import type { Me } from "@/types/api";
import { GenieChat } from "./genie-chat";
import { PastChats } from "./past-chats";

/** "Ask Genie" right drawer on every page except /genie (the caller skips it there). */
export function GeniePanel({ me }: { me: Me }) {
  const { open } = useGenie();
  return (
    <Dialog open={open} onClose={closeGenie} label="Genie" variant="drawer">
      <div className="flex h-dvh flex-col">
        <div className="flex items-center gap-2 border-b-2 border-ink-900 bg-sky-500 py-3 pr-3 pl-5 text-white">
          <SparkIcon width={18} height={18} className="text-saffron-500" />
          <h2 className="mr-auto text-subhead text-white">Genie</h2>
          <PastChats className="inline-flex min-h-9 items-center rounded-full border-2 border-ink-900 bg-white px-3 text-meta font-bold text-ink-900 hover:bg-surface-50" />
          <Link href="/genie" onClick={closeGenie} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink-900 bg-white px-3 text-meta font-bold text-ink-900 hover:bg-surface-50">
            Open full page
          </Link>
          <button type="button" aria-label="Close Genie" onClick={closeGenie} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-white text-ink-900 hover:bg-surface-50">
            <XIcon />
          </button>
        </div>
        <GenieChat me={me} variant="panel" />
      </div>
    </Dialog>
  );
}
