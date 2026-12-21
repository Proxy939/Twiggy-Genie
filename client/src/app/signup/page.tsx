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
    <>
      <Nav me={null} />
      <main className="mx-auto flex max-w-lg flex-col gap-5 px-4 py-10">
        <h1 className="text-2xl font-semibold">Create an account</h1>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="font-medium">Email</span>
            <input className={field} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium">Password</span>
            <input
              className={field}
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="text-sm text-neutral-600">At least 8 characters.</span>
          </label>
          <ProfileFields value={profile} onChange={setProfile} />
          {error && <p role="alert" className="text-chilli-700">{error}</p>}
          <button className={btn} disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p>
          Have an account?{" "}
          <Link href="/login" className="font-semibold text-leaf-700 underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </main>
    </>
  );
}
