"use client";
import Link from "next/link";
import { MapPinIcon } from "@/components/ui/icons";
import { btn, btnQuiet } from "@/components/ui/styles";
import { allergenLabel, dietLabel, rupees } from "@/lib/utils/format";
import { prefillGenie } from "@/stores/genie";
import type { Me } from "@/types/api";

// Diet-neutral: Genie already applies the diet from the profile chips beside it.
const EXAMPLE = "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts";
const QUICK_PROMPTS = ["Quick South Indian under ₹250", "Biryani arriving within 35 minutes"];

const pill = "rounded-full border-2 border-ink-900 bg-white px-3 py-1 font-semibold";

/** City, diet, allergens and budget that Genie applies, with a link to change them. */
export function ProfileChips({ me }: { me: Me }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-meta font-medium text-ink-700">
      <span className={`${pill} inline-flex items-center gap-1`}>
        <MapPinIcon width={13} height={13} className="text-brand-600" />
        {me.profile.city}
      </span>
      <span className={pill}>{dietLabel(me.profile.diet)}</span>
      {me.profile.allergens.length > 0 && <span className={pill}>No {me.profile.allergens.map(allergenLabel).join(", ")}</span>}
      {me.profile.default_budget_inr && <span className={`${pill} tabular-nums`}>Budget {rupees(me.profile.default_budget_inr)}</span>}
      <Link href="/profile" className="px-1.5 font-semibold text-brand-600 hover:underline">
        Edit profile
      </Link>
    </div>
  );
}

/** Example requests. A click puts the text in the composer for the user to edit or send. */
export function PromptButtons() {
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => prefillGenie(EXAMPLE)}
        className="rounded-card border-2 border-ink-900 bg-white px-4 py-2.5 text-left text-body text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-surface-50"
      >
        <span className="font-bold">Try:</span> {EXAMPLE}
      </button>
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => prefillGenie(q)}
            className="rounded-full border-2 border-ink-900 bg-white px-3.5 py-2 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-brand-50"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Empty conversation. `sideDetails`: the page shows chips and prompts in its left column at xl, so hide them here. */
export function GenieIntro({ me, sideDetails = false }: { me: Me | null; sideDetails?: boolean }) {
  const hide = sideDetails ? "xl:hidden" : "";
  return (
    <div className="flex flex-col gap-4 rounded-banner border-2 border-ink-900 bg-sky-50 p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-1.5">
        <p className="font-display text-heading text-ink-900">
          {me ? `What are you in the mood for in ${me.profile.city}?` : "Ask for dinner in plain language."}
        </p>
        <p className="text-body text-ink-700">
          Genie searches open restaurants in {me ? me.profile.city : "your city"}, checks your diet and allergies, fills your cart,
          and always asks before placing an order.
        </p>
      </div>
      {me ? (
        <div className={`flex flex-col gap-4 ${hide}`}>
          <ProfileChips me={me} />
          <PromptButtons />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link href="/login" className={btn}>
            Sign in
          </Link>
          <Link href="/signup" className={btnQuiet}>
            Create account
          </Link>
        </div>
      )}
    </div>
  );
}
