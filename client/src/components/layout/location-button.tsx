"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronDownIcon, MapPinIcon } from "@/components/ui/icons";
import { btnQuiet, popoverPanel } from "@/components/ui/styles";
import { useDismiss } from "@/hooks/use-dismiss";
import type { Me } from "@/types/api";

export function LocationButton({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const p = me.profile;
  const place = p.address_text ? `${p.address_text}, ${p.city}` : p.city;
  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Delivering to ${place}`}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3 text-meta font-semibold text-ink-900 transition-colors hover:bg-surface-100 aria-expanded:bg-surface-100"
      >
        <MapPinIcon width={16} height={16} className="shrink-0 text-brand-600" />
        <span className="hidden max-w-40 truncate sm:block 2xl:max-w-56">{place}</span>
        <ChevronDownIcon width={14} height={14} className="hidden shrink-0 text-ink-600 sm:block" />
      </button>
      {open && (
        <div role="dialog" aria-label="Delivery address" className={`${popoverPanel} absolute left-0 top-full z-40 mt-2 flex w-72 flex-col gap-3 p-4`}>
          <div>
            <p className="text-meta font-semibold text-ink-600">Delivering to</p>
            <p className="mt-0.5 text-body font-semibold text-ink-900">{place}</p>
          </div>
          {/* The server measures from the profile's coordinates when set, else from the city centre. */}
          {(p.lat == null || p.lng == null) && <p className="text-meta text-ink-600">Delivery times are measured from the city centre.</p>}
          <Link href="/profile" onClick={() => setOpen(false)} className={`${btnQuiet} min-h-10 text-meta`}>
            Edit address
          </Link>
        </div>
      )}
    </div>
  );
}
