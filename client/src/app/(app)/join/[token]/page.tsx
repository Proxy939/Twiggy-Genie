"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { EmptyState } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { btn, btnQuiet, btnText, card } from "@/components/ui/styles";
import { useMe } from "@/hooks/use-me";
import { ApiError, joinGroup } from "@/lib/api/client";
/** Landing page of a group order link: sign in, join, then go to the shared cart. */
export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [me] = useMe(false);
  const [error, setError] = useState<ApiError | null>(null);
  const tried = useRef(false);
  useEffect(() => {
    if (!me || tried.current) return;
    tried.current = true;
    joinGroup(token).then(
      (j) => router.replace(j.is_owner ? "/checkout" : `/group/${j.cart_id}`),
      (e) => setError(e instanceof ApiError ? e : new ApiError(0, "Couldn't reach the server. Try again.")),
    );
  }, [me, token, router]);
  const next = encodeURIComponent(`/join/${token}`);
  return (
    <div className="min-h-dvh bg-cream">
      <AppHeader me={me} />
      <main className="page-container pt-10 pb-section">
        <div className="mx-auto max-w-xl">
          {error ? (
            <EmptyState
              title={error.code === "E_SHARE_LINK_INVALID" ? "This link doesn't work anymore" : "Couldn't join this group order"}
              body={
                error.code === "E_SHARE_LINK_INVALID"
                  ? "The order may have been placed, or the link was turned off. Ask for a new link."
                  : error.message
              }
              action={
                <Link href="/home" className={`${btnText} -ml-2.5`}>
                  Go to home
                </Link>
              }
            />
          ) : me === null ? (
            <section className={`${card} flex flex-col gap-5 p-6 sm:p-7`}>
              <div>
                <h1 className="text-title font-bold text-ink-900">You&apos;re invited to a group order</h1>
                <p className="mt-2 text-body text-ink-600">
                  Sign in to add your dishes to a friend&apos;s cart. Each dish is checked against your own diet and allergies.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href={`/login?next=${next}`} className={btn}>
                  Sign in
                </Link>
                <Link href={`/signup?next=${next}`} className={btnQuiet}>
                  Create an account
                </Link>
              </div>
            </section>
          ) : (
            <div aria-busy className="flex flex-col gap-3">
              <span className="sr-only">Joining the group order…</span>
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-32 rounded-card" />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
