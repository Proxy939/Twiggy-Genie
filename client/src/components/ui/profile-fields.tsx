"use client";
import { field } from "@/components/ui/styles";
import { ALLERGENS, CITIES, DIETS, allergenLabel } from "@/lib/utils/format";
import type { Profile } from "@/types/api";

export type ProfileDraft = Pick<Profile, "name" | "address_text" | "phone" | "city" | "diet" | "allergens" | "default_budget_inr">;

/** Profile inputs shared by signup and the profile page. Genie and search read these on the server. */
export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (v: ProfileDraft) => void }) {
  const set = (patch: Partial<ProfileDraft>) => onChange({ ...value, ...patch });
  return (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="text-meta font-semibold text-ink-900">Name</span>
        <input
          className={field}
          placeholder="Your name"
          value={value.name ?? ""}
          onChange={(e) => set({ name: e.target.value })}
          autoComplete="name"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-meta font-semibold text-ink-900">City</span>
          <select className={field} value={value.city} onChange={(e) => set({ city: e.target.value })}>
            {CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-meta font-semibold text-ink-900">Diet</span>
          <select className={field} value={value.diet} onChange={(e) => set({ diet: e.target.value })}>
            {DIETS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-meta font-semibold text-ink-900">Delivery address</span>
        <input
          className={field}
          placeholder="Flat, street, landmark"
          value={value.address_text ?? ""}
          onChange={(e) => set({ address_text: e.target.value })}
          autoComplete="street-address"
        />
        <span className="text-meta text-ink-600">Delivery times are measured from the city centre.</span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-meta font-semibold text-ink-900">Phone (optional)</span>
        <input
          className={field}
          type="tel"
          inputMode="tel"
          placeholder="98765 43210"
          value={value.phone ?? ""}
          onChange={(e) => set({ phone: e.target.value })}
          autoComplete="tel"
        />
        <span className="text-meta text-ink-600">Indian mobile number, for the delivery partner.</span>
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-meta font-semibold text-ink-900">Allergies</legend>
        <p className="text-meta text-ink-600">Dishes with these never reach your cart.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <label
              key={a}
              className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-3.5 text-meta font-bold text-ink-900 transition-all hover:-translate-y-0.5 hover:bg-surface-50 has-checked:bg-sky-500 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-sky-500 has-focus-visible:outline-offset-2"
            >
              <input
                type="checkbox"
                checked={value.allergens.includes(a)}
                onChange={(e) =>
                  set({ allergens: e.target.checked ? [...value.allergens, a] : value.allergens.filter((x) => x !== a) })
                }
                className="sr-only"
              />
              <span>{allergenLabel(a)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-meta font-semibold text-ink-900">Usual budget per order (₹, optional)</span>
        <input
          className={field}
          type="number"
          min={1}
          max={50000}
          placeholder="e.g. 400"
          inputMode="numeric"
          value={value.default_budget_inr ?? ""}
          onChange={(e) => set({ default_budget_inr: e.target.value ? Number(e.target.value) : null })}
        />
      </label>
    </>
  );
}

/** Drop empty optional fields: the server treats a sent field as a change. Phone is always sent, so emptying it clears it. */
export const toPayload = (v: ProfileDraft) => ({
  city: v.city,
  diet: v.diet,
  allergens: v.allergens,
  phone: v.phone?.trim() || null,
  ...(v.name ? { name: v.name } : {}),
  ...(v.address_text ? { address_text: v.address_text } : {}),
  ...(v.default_budget_inr ? { default_budget_inr: v.default_budget_inr } : {}),
});
