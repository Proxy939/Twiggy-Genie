"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { btn, field, Nav } from "@/components/ui/nav";
import { ProfileFields, toPayload, type ProfileDraft } from "@/components/ui/profile-fields";
import { setToken, signup } from "@/lib/api/client";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<ProfileDraft>({
    name: "",
    address_text: "",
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
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the account. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-surface-50">
      <Nav me={null} />
      <main className="mx-auto flex max-w-lg flex-col gap-5 px-4 py-10">
        <div className="flex justify-center">
          <div className="inline-flex rounded-full bg-surface-100 p-1 text-sm font-semibold">
            <Link href="/login" className="rounded-full px-5 py-1.5 text-ink-600 hover:text-ink-900">
              Sign in
            </Link>
            <span className="rounded-full bg-ink-900 px-5 py-1.5 text-white">Sign up</span>
          </div>
        </div>

        <section className="flex flex-col gap-5 rounded-2xl border border-line-200 bg-white p-6 sm:p-7">
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink-900">Create an account</h1>
            <p className="mt-1 text-sm text-ink-600">Set your city, diet, and allergies once so every order stays safe.</p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink-900">Email</span>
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
              <span className="text-sm font-semibold text-ink-900">Password</span>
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
              <span className="text-xs text-ink-600">At least 8 characters.</span>
            </label>

            <div className="border-t border-line-200 pt-2 flex flex-col gap-4">
              <ProfileFields value={profile} onChange={setProfile} />
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-chilli-50 px-3.5 py-2.5 text-sm font-medium text-chilli-700">
                {error}
              </p>
            )}
            <button type="submit" className={`${btn} mt-1 w-full`} disabled={busy}>
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="text-center text-sm text-ink-600">
            Have an account?{" "}
            <Link href="/login" className="font-semibold text-brand-600 hover:underline">
              Sign in
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
