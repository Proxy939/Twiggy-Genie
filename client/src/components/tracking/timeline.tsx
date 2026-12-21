import { statusLabel } from "@/lib/utils/format";
import type { Order } from "@/types/api";

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function Timeline({ order }: { order: Order }) {
  return (
    <ol>
      {order.timeline.map((s) => (
        <li
          key={s.status}
          data-on={s.reached}
          className="border-l-2 border-neutral-200 pb-4 pl-4 data-[on=true]:border-leaf-700"
        >
          <p className={s.reached ? "font-medium" : "text-neutral-500"}>
            {statusLabel(s.status)}
            {!s.reached && <span className="sr-only"> (not yet)</span>}
          </p>
          <p className="text-sm tabular-nums text-neutral-600">{s.reached ? time(s.at) : `Expected about ${time(s.at)}`}</p>
        </li>
      ))}
    </ol>
  );
}
