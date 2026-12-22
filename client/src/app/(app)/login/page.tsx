"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { AuthPhoto, AuthTabs } from "@/components/layout/auth-parts";
import { InlineAlert } from "@/components/ui/alert";
import { GenerateReveal } from "@/components/ui/generate-reveal";
import { btn, card, field } from "@/components/ui/styles";
import { login, setToken } from "@/lib/api/client";
import { safeNext } from "@/lib/utils/next-path";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setToken((await login({ email, password })).token);
      router.replace(safeNext());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={null} />
      <main className="page-container grid gap-8 py-8 lg:grid-cols-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 lg:col-span-5 lg:max-w-none lg:justify-center xl:px-8">
          <AuthTabs active="login" />
          <GenerateReveal duration={1250}>
            <section className={`${card} flex flex-col gap-5 p-6 sm:p-7`}>
            <div>
              <h1 className="text-title font-bold text-ink-900">Sign in</h1>
              <p className="mt-1 text-body text-ink-600">Continue ordering with your saved city, diet, and allergy checks.</p>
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
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error && <InlineAlert tone="error">{error}</InlineAlert>}
              <button type="submit" className={`${btn} mt-1 w-full`} disabled={busy} aria-busy={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <p className="text-center text-meta text-ink-600">
              New here?{" "}
              <Link href="/signup" className="font-semibold text-brand-600 hover:underline">
                Create an account
              </Link>
            </p>
            </section>
          </GenerateReveal>
        </div>
        <AuthPhoto src="/food/thali.jpg" text="Every menu is checked against your diet and allergies." />
      </main>
    </div>
  );
}
