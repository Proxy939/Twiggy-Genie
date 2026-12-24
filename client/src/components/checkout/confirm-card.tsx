"use client";
import { useId, useState } from "react";
import { HighValueDialog } from "@/components/checkout/high-value-dialog";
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
  optional = false,
  save,
}: {
  label: string;
  value: string | null;
  type?: string;
  autoComplete: string;
  placeholder: string;
  hint?: string;
  editable: boolean;
  optional?: boolean;
  save: (v: string | null) => Promise<string | null>;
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
    if (!draft.trim() && !(optional && shown)) return; // an empty optional field clears the saved value
    setBusy(true);
    setErr("");
    try {
      const saved = await save(draft.trim() || null);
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
 * A labelled region, not a dialog: focus stays in the composer ("order it") and a status line announces it.
 * Place order sends a chat message; Genie places the order in that next turn, so every backend gate still
 * applies. The phone comes from the profile (`phone`), never from the tool output the model sees.
 */
export function ConfirmCard({
  preview,
  phone,
  onPhone,
  active,
  onConfirm,
  onEdit,
}: {
  preview: Preview;
  phone: string | null;
  onPhone: (phone: string | null) => void;
  active: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}) {
  // Place order waits for every profile save, so the order snapshots the edited address and phone.
  const [saving, setSaving] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const a = preview.delivery_address;
  const needsSecondConfirm = preview.high_value || Boolean(preview.over_budget);
  const saveProfile = async (patch: ProfileUpdate, key: "address_text" | "phone") => {
    setSaving((n) => n + 1);
    try {
      return (await updateProfile(patch)).profile[key] ?? null;
    } finally {
      setSaving((n) => n - 1);
    }
  };

  return (
    <GenerateReveal onceKey="genie:confirm-card" variant="ui" duration={1400} reveal="fade" revealAt={820} fadeDuration={420}>
      <section role="region" aria-label="Checkout" className="overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card">
        {active && (
          <p role="status" className="sr-only">
            Checkout is ready. Press Place order, or say &quot;order it&quot;.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-900 bg-sky-50 px-4 py-3">
          <h3 className="flex items-center gap-2 text-body font-bold text-ink-900">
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
                value={phone}
                type="tel"
                autoComplete="tel"
                placeholder="98765 43210"
                hint="Indian mobile number, for the delivery partner."
                editable={active}
                optional
                save={async (v) => {
                  const saved = await saveProfile({ phone: v }, "phone");
                  onPhone(saved);
                  return saved;
                }}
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

          {preview.high_value && preview.over_budget && preview.budget_inr != null ? (
            <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
              Above your {rupees(preview.budget_inr)} budget and above ₹2,000, so Genie will ask you to confirm once more.
            </p>
          ) : preview.high_value ? (
            <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
              This order is above ₹2,000, so Genie will ask you to confirm it twice.
            </p>
          ) : preview.over_budget && preview.budget_inr != null ? (
            <p className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
              Above your {rupees(preview.budget_inr)} budget, so Genie will ask you to confirm once more.
            </p>
          ) : null}
          {preview.warnings
            .filter(
              (w) =>
                !(w.code === "E_BUDGET_WARNING" && preview.over_budget) &&
                !(w.code === "E_ABOVE_2000" && preview.high_value),
            )
            .map((w) => (
              <p key={w.code} className="rounded-thumb bg-chilli-50 px-3 py-2 text-meta font-medium text-chilli-700">
                {w.message}
              </p>
            ))}

          {active && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => (needsSecondConfirm ? setConfirmOpen(true) : onConfirm())}
                disabled={saving > 0}
                aria-busy={saving > 0 || undefined}
                className={`${btn} flex-1 sm:flex-none`}
              >
                Place order
              </button>
              <button type="button" onClick={onEdit} className={`${btnQuiet} flex-1 sm:flex-none`}>
                Keep chatting
              </button>
            </div>
          )}
        </div>
      </section>
      <HighValueDialog
        open={confirmOpen}
        total={preview.total_inr}
        highValue={preview.high_value}
        budget={preview.over_budget ? (preview.budget_inr ?? null) : null}
        busy={false}
        onConfirm={() => {
          setConfirmOpen(false);
          onConfirm();
        }}
        onClose={() => setConfirmOpen(false)}
      />
    </GenerateReveal>
  );
}
