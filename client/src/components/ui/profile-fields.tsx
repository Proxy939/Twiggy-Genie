"use client";
import { field } from "@/components/ui/nav";
import { ALLERGENS, CITIES, DIETS, allergenLabel } from "@/lib/utils/format";
import type { Profile } from "@/types/api";

export type ProfileDraft = Pick<Profile, "name" | "address_text" | "city" | "diet" | "allergens" | "default_budget_inr">;

/** Profile inputs shared by signup and the profile page. Genie and search read these on the server. */
export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (v: ProfileDraft) => void }) {
  const set = (patch: Partial<ProfileDraft>) => onChange({ ...value, ...patch });
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Name</span>
        <input className={field} value={value.name ?? ""} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">City</span>
          <select className={field} value={value.city} onChange={(e) => set({ city: e.target.value })}>
            {CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Diet</span>
          <select className={field} value={value.diet} onChange={(e) => set({ diet: e.target.value })}>
            {DIETS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Delivery address</span>
        <input
          className={field}
          value={value.address_text ?? ""}
          onChange={(e) => set({ address_text: e.target.value })}
          autoComplete="street-address"
        />
        <span className="text-sm text-neutral-600">Delivery times are measured from the city centre.</span>
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="font-medium">Allergies</legend>
        <p className="text-sm text-neutral-600">Dishes with these never reach your cart.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <label key={a} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-3 has-checked:border-leaf-700 has-checked:bg-leaf-50">
              <input
                type="checkbox"
                checked={value.allergens.includes(a)}
                onChange={(e) => set({ allergens: e.target.checked ? [...value.allergens, a] : value.allergens.filter((x) => x !== a) })}
                className="accent-leaf-700"
              />
              {allergenLabel(a)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Usual budget per order (₹, optional)</span>
        <input
          className={field}
          type="number"
          min={1}
          max={50000}
          inputMode="numeric"
          value={value.default_budget_inr ?? ""}
          onChange={(e) => set({ default_budget_inr: e.target.value ? Number(e.target.value) : null })}
        />
      </label>
    </>
  );
}

/** Drop empty optional fields: the server treats a sent field as a change. */
export const toPayload = (v: ProfileDraft) => ({
  city: v.city,
  diet: v.diet,
  allergens: v.allergens,
  ...(v.name ? { name: v.name } : {}),
  ...(v.address_text ? { address_text: v.address_text } : {}),
  ...(v.default_budget_inr ? { default_budget_inr: v.default_budget_inr } : {}),
});
