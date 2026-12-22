"use client";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { SparkIcon, XIcon } from "@/components/ui/icons";
import { btnText, iconBtn } from "@/components/ui/styles";
import { closeGenie, useGenie } from "@/stores/genie";
import type { Me } from "@/types/api";
import { GenieChat } from "./genie-chat";

/** "Ask Genie" right drawer on every page except /genie (the caller skips it there). */
export function GeniePanel({ me }: { me: Me }) {
  const { open } = useGenie();
  return (
    <Dialog open={open} onClose={closeGenie} label="Genie" variant="drawer">
      <div className="flex h-dvh flex-col">
        <div className="flex items-center gap-2 border-b border-line-200 py-3 pr-3 pl-5">
          <SparkIcon width={18} height={18} className="text-saffron-500" />
          <h2 className="mr-auto text-subhead font-bold text-ink-900">Genie</h2>
          <Link href="/genie" onClick={closeGenie} className={btnText}>
            Open full page
          </Link>
          <button type="button" aria-label="Close Genie" onClick={closeGenie} className={iconBtn}>
            <XIcon />
          </button>
        </div>
        <GenieChat me={me} variant="panel" />
      </div>
    </Dialog>
  );
}
