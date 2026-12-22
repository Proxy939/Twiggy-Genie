"use client";
import { MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";

const step =
  "inline-flex size-8 max-md:size-11 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-white disabled:opacity-40";

/** − n + pill. With `trashAtMin`, the minus at the minimum becomes "Remove {label}" and calls onChange(min - 1). */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 50,
  busy = false,
  label,
  trashAtMin = false,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  busy?: boolean;
  label: string;
  trashAtMin?: boolean;
}) {
  const trash = trashAtMin && value <= min;
  return (
    <div aria-busy={busy} className="inline-flex items-center self-start rounded-full border-2 border-ink-900 bg-surface-50 p-0.5">
      <button
        type="button"
        aria-label={trash ? `Remove ${label}` : `Remove one ${label}`}
        disabled={busy || (!trash && value <= min)}
        onClick={() => onChange(value - 1)}
        className={step}
      >
        {trash ? <TrashIcon width={14} height={14} /> : <MinusIcon width={14} height={14} />}
      </button>
      <span aria-live="polite" className="min-w-6 text-center text-meta font-semibold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        aria-label={`Add one ${label}`}
        disabled={busy || value >= max}
        onClick={() => onChange(value + 1)}
        className={step}
      >
        <PlusIcon width={14} height={14} />
      </button>
    </div>
  );
}
