"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { GeniePanel } from "@/components/chat/genie-panel";
import { SparkIcon } from "@/components/ui/icons";
import { useGroupSync } from "@/hooks/use-group-sync";
import { loadCart } from "@/stores/cart";
import { openGenie } from "@/stores/genie";
import type { Me } from "@/types/api";
import { AccountMenu } from "./account-menu";
import { CartButton } from "./cart-button";
import { LocationButton } from "./location-button";
import { SearchBox } from "./search-box";

const LINKS = [
  ["/home", "Home"],
  ["/restaurants", "Restaurants"],
  ["/genie", "Genie"],
  ["/orders", "Orders"],
] as const;

/** Sticky landing-matched pill navbar over a warm Twiggy orange bar. */
export function AppHeader({ me }: { me: Me | null | undefined }) {
  const path = usePathname();
  const onGenie = path === "/genie"; // the page has its own chat; a second composer would duplicate "Message Genie"
  useEffect(() => {
    if (me) loadCart();
  }, [me]);
  useGroupSync(me);

  return (
    <header className="sticky top-0 z-30 border-b-3 border-ink-900 bg-brand-500 py-2.5">
      <div className="page-container">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-3xl border-2 border-ink-900 bg-white px-3 py-2 shadow-btn lg:min-h-[3.75rem] lg:flex-nowrap lg:gap-x-3 lg:rounded-full lg:px-4 lg:py-1.5">
          <Link href="/" className="mr-1 flex shrink-0 items-center gap-2 transition-transform hover:scale-[1.03]">
            <img src="/landing/images/twiggy-logo.svg" alt="Twiggy Genie" className="h-10 w-auto" />
          </Link>

          {me && <LocationButton me={me} />}
          {me && <SearchBox className="order-last w-full lg:order-none lg:w-auto lg:max-w-search lg:flex-1" />}

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {me ? (
              <>
                <nav aria-label="Main" className="mr-1 hidden items-center gap-1 xl:flex">
                  {LINKS.map(([href, label]) => (
                    <Link
                      key={href}
                      href={href}
                      aria-current={path.startsWith(href) ? "page" : undefined}
                      // Genie is always blue so it stands out; the current page also gets the dark border.
                      className={`inline-flex min-h-10 items-center rounded-full px-3.5 font-display text-body uppercase tracking-wide transition-colors ${href === "/genie" ? "bg-sky-500 text-white hover:bg-sky-600" : "text-ink-900 hover:bg-surface-100"} aria-[current=page]:border-2 aria-[current=page]:border-ink-900 aria-[current=page]:bg-sky-500 aria-[current=page]:text-white`}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
                {!onGenie && (
                  <button
                    type="button"
                    onClick={() => openGenie()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-sky-500 px-3 font-display text-meta uppercase tracking-wide text-white shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-600 active:translate-y-0.5 active:shadow-none sm:px-4"
                  >
                    <SparkIcon width={16} height={16} className="text-saffron-500" />
                    <span className="max-sm:sr-only">Ask Genie</span>
                  </button>
                )}
                <CartButton />
                <AccountMenu me={me} />
              </>
            ) : me === null && path !== "/login" && path !== "/signup" ? (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-10 items-center rounded-full border-2 border-transparent px-4 font-display text-meta uppercase tracking-wide text-ink-900 transition-colors hover:border-ink-900 hover:bg-surface-50"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-10 items-center rounded-full border-2 border-ink-900 bg-sky-500 px-4 font-display text-meta uppercase tracking-wide text-white shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-600 active:translate-y-0.5 active:shadow-none"
                >
                  Sign up
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>
      {me && <CartDrawer />}
      {me && !onGenie && <GeniePanel me={me} />}
    </header>
  );
}
