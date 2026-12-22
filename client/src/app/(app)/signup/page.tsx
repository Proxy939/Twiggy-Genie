"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AuthPhoto, AuthTabs } from "@/components/layout/auth-parts";
import { InlineAlert } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { btn, card, field } from "@/components/ui/styles";
import { ProfileFields, toPayload, type ProfileDraft } from "@/components/ui/profile-fields";
import { setToken, signup } from "@/lib/api/client";
import { safeNext } from "@/lib/utils/next-path";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<ProfileDraft>({
    name: "",
    address_text: "",
    phone: "",
    city: "Bengaluru",
    diet: "veg",
    allergens: [],
    default_budget_inr: null,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setToken((await signup({ email, password, ...toPayload(profile) })).token);
      router.replace(safeNext());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the account. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={null} />
      <main className="page-container grid gap-8 py-8 lg:grid-cols-12">
        <div className="mx-auto flex w-full max-w-lg flex-col gap-5 lg:col-span-5 lg:max-w-none xl:px-8">
          <AuthTabs active="signup" />
          <GenerateReveal duration={1250}>
            <section className={`${card} flex flex-col gap-5 p-6 sm:p-7`}>
            <div>
              <h1 className="text-title font-bold text-ink-900">Create an account</h1>
              <p className="mt-1 text-body text-ink-600">Set your city, diet, and allergies once so every order stays safe.</p>
            </div>

            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-meta font-semibold text-ink-900">Email</span>
                <input
                  className={field}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-meta font-semibold text-ink-900">Password</span>
                <input
                  className={field}
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="text-meta text-ink-600">At least 8 characters.</span>
              </label>

              <div className="flex flex-col gap-4 border-t border-line-200 pt-2">
                <ProfileFields value={profile} onChange={setProfile} />
              </div>

              {error && <InlineAlert tone="error">{error}</InlineAlert>}
              <button type="submit" className={`${btn} mt-1 w-full`} disabled={busy} aria-busy={busy}>
                {busy ? "Creating account…" : "Create account"}
              </button>
            </form>

            <p className="text-center text-meta text-ink-600">
              Have an account?{" "}
              <Link href="/login" className="font-semibold text-brand-600 hover:underline">
                Sign in
              </Link>
            </p>
            </section>
          </GenerateReveal>
        </div>
        <AuthPhoto src="/food/dosa.jpg" text="Set your diet and allergies once. Menus show what suits you." />
      </main>
    </div>
  );
}
