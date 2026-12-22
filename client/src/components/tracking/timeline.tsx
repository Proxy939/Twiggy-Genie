import { BikeIcon, CheckIcon, HomeIcon, StoreIcon } from "@/components/ui/icons";
import { statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

const STAGES = [
  { key: "PLACED", label: "Placed", Icon: CheckIcon },
  { key: "PREPARING", label: "Preparing", Icon: StoreIcon },
  { key: "OUT_FOR_DELIVERY", label: "On the way", Icon: BikeIcon },
  { key: "DELIVERED", label: "Delivered", Icon: HomeIcon },
] as const;

const RANK: Record<string, number> = { PLACED: 0, ACCEPTED: 0, PREPARING: 1, OUT_FOR_DELIVERY: 2, DELIVERED: 3 };

/** Horizontal 4-stage milestone bar shared by chat status cards, the home order bar and the tracking page. */
export function OrderProgressBar({ status }: { status: string }) {
  if (status === "CANCELLED") {
    return <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">This order was cancelled.</p>;
  }
  const active = RANK[status] ?? 0;
  return (
    <div aria-hidden className="flex items-center">
      {STAGES.map(({ key, Icon }, i) => {
        const done = i <= active;
        const current = i === active && status !== "DELIVERED";
        return (
          <div key={key} className={`flex items-center ${i < STAGES.length - 1 ? "flex-1" : ""}`}>
            <span
              className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 transition-colors ${
                current
                  ? "bg-brand-500 text-ink-900 ring-4 ring-brand-100"
                  : done
                    ? "bg-ink-900 text-white"
                    : "bg-white text-ink-500"
              }`}
            >
              <Icon width={15} height={15} />
            </span>
            {i < STAGES.length - 1 && (
              <span className={`mx-1.5 h-1.5 flex-1 rounded-full ${i < active ? "bg-ink-900" : "bg-line-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Timeline({ order }: { order: Order }) {
  return (
    <ol className="flex flex-col">
      {order.timeline.map((s, idx) => {
        const isLast = idx === order.timeline.length - 1;
        const isCurrent = s.status === order.status;
        return (
          <li key={s.status} data-on={s.reached} className="relative flex gap-3.5 pb-5 last:pb-0">
            <div className="flex flex-col items-center">
              <span
                aria-hidden
                className={`mt-1 size-3 shrink-0 rounded-full border-2 ${
                  isCurrent
                    ? "border-brand-600 bg-brand-600 ring-4 ring-brand-50"
                    : s.reached
                      ? "border-ink-900 bg-ink-900"
                      : "border-line-300 bg-white"
                }`}
              />
              {!isLast && <span aria-hidden className={`mt-1 w-0.5 flex-1 ${s.reached ? "bg-ink-900" : "bg-line-200"}`} />}
            </div>
            <div className="min-w-0 pb-1">
              <p className={`text-body ${isCurrent ? "font-bold text-ink-900" : s.reached ? "font-semibold text-ink-900" : "text-ink-500"}`}>
                {statusLabel(s.status)}
                {!s.reached && <span className="sr-only"> (not yet)</span>}
              </p>
              <p className="text-meta tabular-nums text-ink-600">{s.reached ? time(s.at) : `Expected about ${time(s.at)}`}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
