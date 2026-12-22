"use client";
import { useState } from "react";
import { InlineAlert } from "@/components/ui/alert";
import { Photo } from "@/components/ui/photo";
import { QuantityStepper } from "@/components/ui/stepper";
import { removeGroupItem, updateGroupItem } from "@/lib/api/client";
import { dishPhoto } from "@/lib/images";
import { rupees } from "@/lib/utils/format";
import type { GroupCart as Group } from "@/types/api";
/** A friend's view of a shared cart: every line with who added it; steppers only on the viewer's own lines. */
export function GroupCart({ group, onChange }: { group: Group; onChange: (g: Group) => void }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const active = group.status === "active";
  async function change(dishId: string, n: number) {
    if (busyId || !group.cart_id) return;
    setBusyId(dishId);
    setErr("");
    try {
      onChange(await (n <= 0 ? removeGroupItem(group.cart_id, dishId) : updateGroupItem(group.cart_id, dishId, n)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't update the cart. Try again.");
    } finally {
      setBusyId(null);
    }
  }
  const names = group.members.map((m) => m.name).join(", ");
  return (
    <div className="flex flex-col gap-4">
      {group.items.length === 0 ? (
        <p className="text-body text-ink-600">No dishes yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line-200 border-y border-line-200">
          {group.items.map((i) => (
            <li key={i.dish_id} className="flex gap-3 py-3">
              <Photo src={dishPhoto(i.name)} alt="" sizes="56px" className="size-14 shrink-0 rounded-thumb" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-meta font-semibold text-ink-900">
                    <span className="tabular-nums">{i.quantity} ×</span> {i.name}
                  </p>
                  <span className="shrink-0 text-meta font-semibold tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
                </div>
                <p className="text-meta text-ink-600">Added by {i.mine ? "you" : i.added_by_name}</p>
                {active && i.mine && (
                  <QuantityStepper
                    value={i.quantity}
                    label={i.name}
                    trashAtMin
                    busy={busyId !== null}
                    onChange={(n) => change(i.dish_id, n)}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-meta">
        <dt className="text-body font-semibold text-ink-900">Total</dt>
        <dd className="text-right text-body font-bold tabular-nums text-ink-900">{rupees(group.total_inr)}</dd>
        <dt className="text-ink-600">In this order</dt>
        <dd className="text-right text-ink-600">{names}</dd>
      </dl>
      {err && <InlineAlert tone="error">{err}</InlineAlert>}
      {active && <InlineAlert>Only {group.owner_name} can place the order.</InlineAlert>}
    </div>
  );
}
