"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { SparkIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { openGenie } from "@/stores/genie";

const action =
  "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink-900 bg-brand-500 px-5 text-body font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-[#ff9a2e] active:translate-y-0.5 active:shadow-none";

function Banner({ photo, title, body, children }: { photo: string; title: ReactNode; body: string; children: ReactNode }) {
  return (
    // 5:2 where the text fits in it (one column from sm, two up from xl); on phones and two-up at lg the text sets the height.
    <div className="relative isolate flex w-full overflow-hidden rounded-banner border-2 border-ink-900 bg-ink-900 shadow-card sm:aspect-banner lg:max-xl:aspect-auto">
      <Photo src={photo} alt="" sizes="(min-width: 1024px) 50vw, 100vw" priority className="absolute! inset-0 -z-10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-ink-900/90 via-ink-900/60 to-ink-900/10" />
      <div className="flex max-w-md flex-col items-start justify-center gap-3 p-6 lg:p-8">
        <h2 className="text-heading text-white">{title}</h2>
        <p className="text-body text-white/90">{body}</p>
        {children}
      </div>
    </div>
  );
}

/** Two true messages: ordering by chat, and the demo's ₹0 delivery fee. No invented offers. */
export function PromoBanners({ signedIn }: { signedIn: boolean }) {
  const spark = <SparkIcon width={18} height={18} className="text-ink-900" />;
  return (
    <section aria-label="Ways to order" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Banner
        photo="/food/thali.jpg"
        title="Order by chatting with Genie"
        body="Say what you feel like, your budget and how soon. Genie fills the cart and asks before it orders."
      >
        {/* The panel lives in the signed-in header; signed-out visitors get the page with its sign-in prompt. */}
        {signedIn ? (
          <button type="button" onClick={() => openGenie()} className={action}>
            {spark}
            Ask Genie
          </button>
        ) : (
          <Link href="/genie" className={action}>
            {spark}
            Ask Genie
          </Link>
        )}
      </Banner>
      <Banner photo="/food/chicken-biryani.jpg" title="₹0 delivery fee on every order" body="This is a demo. You pay on delivery.">
        <Link href="/restaurants" className={action}>
          Browse restaurants
        </Link>
      </Banner>
    </section>
  );
}
