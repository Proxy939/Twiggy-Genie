"use client";
import { useEffect, useId, useRef, useState } from "react";
import { PaymentSection } from "@/components/checkout/payment-section";
import { ClockIcon, MapPinIcon, StoreIcon } from "@/components/ui/icons";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { btn, btnQuiet, btnText, field } from "@/components/ui/styles";
import { updateProfile } from "@/lib/api/client";
import { rupees } from "@/lib/utils/format";
import type { Preview, ProfileUpdate } from "@/types/api";

/** A profile value shown with Edit, or as an input + Save. Saving updates the profile the order is placed with. */
function EditableField({
  label,
  value,
  type = "text",
  autoComplete,
  placeholder,
  hint,
  editable,
  save,
}: {
  label: string;
  value: string | null;
  type?: string;
  autoComplete: string;
  placeholder: string;
  hint?: string;
  editable: boolean;
  save: (v: string) => Promise<string | null>;
}) {
  const [shown, setShown] = useState(value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const id = useId();
  const name = label.replace(" (optional)", "").toLowerCase();
  // No value yet: show the input straight away.
  const open = editable && (editing || !shown);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const saved = await save(draft.trim());
      setShown(saved);
      setDraft(saved ?? "");
      setEditing(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : `Couldn't save your ${name}.`);
    } finally {
      setBusy(false);
    }
  }

  if (open) {
    return (
      <form onSubmit={onSave} className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-meta font-semibold text-ink-900">
          {label}
        </label>
        <span className="flex gap-2">
          <input
            id={id}
            className={field}
            type={type}
            inputMode={type === "tel" ? "tel" : undefined}
            autoComplete={autoComplete}
            placeholder={placeholder}
            value={draft}
            aria-invalid={!!err || undefined}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" disabled={busy} aria-busy={busy} className={`${btnQuiet} shrink-0`}>
            Save
          </button>
        </span>
        {err ? (
          <p role="alert" className="text-meta font-medium text-chilli-700">
            {err}
          </p>
        ) : (
          hint && <p className="text-meta text-ink-600">{hint}</p>
        )}
      </form>
    );
  }
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="min-w-0 text-meta">
        <span className="block text-ink-600">{label}</span>
        <span className="font-semibold text-ink-900">{shown || "Not added"}</span>
      </p>
      {editable && (
        <button type="button" onClick={() => setEditing(true)} className={btnText} aria-label={`Edit ${name}`}>
          Edit
        </button>
      )}
    </div>
  );
}

/**
 * The in-chat checkout from preview_order: address, phone, payment and the backend's items and total.
 * Non-modal on purpose, so the composer stays usable ("order it"). Place order sends a chat message;
 * Genie places the order in that next turn, so every backend gate still applies.
 */
export function ConfirmCard({
  preview,
  active,
  onConfirm,
  onEdit,
}: {
  preview: Preview;
  active: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (active) heading.current?.focus();
  }, [active]);
  const a = preview.delivery_address;
  const saveProfile = async (patch: ProfileUpdate, key: "address_text" | "phone") => (await updateProfile(patch)).profile[key] ?? null;

  return (
    <GenerateReveal onceKey="genie:confirm-card" variant="ui" duration={1400} reveal="fade" revealAt={820} fadeDuration={420}>
      <section role="dialog" aria-label="Checkout" className="overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-900 bg-sky-50 px-4 py-3">
          <h3 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-body font-bold text-ink-900 focus:outline-none">
            <StoreIcon width={16} height={16} className="text-brand-600" />
            <span>Checkout · {preview.restaurant.name}</span>
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-meta font-semibold tabular-nums text-ink-900">
            <ClockIcon width={13} height={13} className="text-ink-600" />
            About {preview.eta_minutes} min
          </span>
        </div>

        <div className="flex flex-col gap-4 p-4">
          <div className="flex gap-2 rounded-thumb bg-surface-50 px-3 py-2.5">
            <MapPinIcon width={16} height={16} className="mt-0.5 shrink-0 text-ink-600" />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <EditableField
                label="Delivery address"
                value={a.address_text}
                autoComplete="street-address"
                placeholder="Flat, street, landmark"
                hint={`Delivering in ${a.city}.`}
                editable={active}
                save={(v) => saveProfile({ address_text: v }, "address_text")}
              />
              <EditableField
                label="Phone (optional)"
                value={a.phone ?? null}
                type="tel"
                autoComplete="tel"
                placeholder="98765 43210"
                hint="Indian mobile number, for the delivery partner."
                editable={active}
                save={(v) => saveProfile({ phone: v }, "phone")}
              />
            </div>
          </div>

          {active && <PaymentSection />}

          <ul className="divide-y divide-line-200 text-meta">
            {preview.items.map((i) => (
              <li key={i.dish_id} className="flex justify-between gap-3 py-2">
                <span className="text-ink-900">
                  <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
                </span>
                <span className="font-medium tabular-nums text-ink-900">{rupees(i.line_total_inr)}</span>
              </li>
            ))}
          </ul>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line-200 pt-3 text-body">
            <dt className="font-bold text-ink-900">Total</dt>
            <dd className="text-right font-bold tabular-nums text-ink-900">{rupees(preview.total_inr)}</dd>
          </dl>

          {preview.high_value && (
            <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
              This order is above ₹2,000, so Genie will ask you to confirm it twice.
            </p>
          )}
          {preview.warnings.map((w) => (
            <p key={w.code} className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
              {w.message}
            </p>
          ))}

          {active && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={onConfirm} className={`${btn} flex-1 sm:flex-none`}>
                Place order
              </button>
              <button type="button" onClick={onEdit} className={`${btnQuiet} flex-1 sm:flex-none`}>
                Keep chatting
              </button>
            </div>
          )}
        </div>
      </section>
    </GenerateReveal>
  );
}
