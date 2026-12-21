"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { btn, field, Nav } from "@/components/ui/nav";
import { login, setToken } from "@/lib/api/client";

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
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-surface-50">
      <Nav me={null} />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-10">
        <div className="flex justify-center">
          <div className="inline-flex rounded-full bg-surface-100 p-1 text-sm font-semibold">
            <span className="rounded-full bg-ink-900 px-5 py-1.5 text-white">Sign in</span>
            <Link href="/signup" className="rounded-full px-5 py-1.5 text-ink-600 hover:text-ink-900">
              Sign up
            </Link>
          </div>
        </div>

        <section className="flex flex-col gap-5 rounded-2xl border border-line-200 bg-white p-6 sm:p-7">
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink-900">Sign in</h1>
            <p className="mt-1 text-sm text-ink-600">Continue ordering with your saved city, diet, and allergy checks.</p>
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
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="rounded-xl bg-chilli-50 px-3.5 py-2.5 text-sm font-medium text-chilli-700">
                {error}
              </p>
            )}
            <button type="submit" className={`${btn} mt-1 w-full`} disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-center text-sm text-ink-600">
            New here?{" "}
            <Link href="/signup" className="font-semibold text-brand-600 hover:underline">
              Create an account
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
