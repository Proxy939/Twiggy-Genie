"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { GeniePanel } from "@/components/chat/genie-panel";
import { SparkIcon } from "@/components/ui/icons";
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
] as const;

/** Sticky top bar on every page. One row from lg; below lg the search drops to its own row. */
export function AppHeader({ me }: { me: Me | null | undefined }) {
  const path = usePathname();
  const onGenie = path === "/genie"; // the page has its own chat; a second composer would duplicate "Message Genie"
  useEffect(() => {
    if (me) loadCart();
  }, [me]);

  return (
    <header className="sticky top-0 z-30 border-b border-line-200 bg-white">
      <div className="page-container flex flex-wrap items-center gap-x-2 gap-y-2 py-3 lg:h-header lg:flex-nowrap lg:gap-x-3 lg:py-0">
        <Link href="/" className="mr-1 flex shrink-0 items-center gap-2 text-subhead font-bold text-ink-900">
          <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-brand-600 text-body font-bold text-white">
            T
          </span>
          <span>Twiggy Genie</span>
        </Link>

        {me && <LocationButton me={me} />}
        {me && <SearchBox className="order-last w-full lg:order-none lg:w-auto lg:max-w-search lg:flex-1" />}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {me ? (
            <>
              <nav aria-label="Main" className="mr-1 hidden items-center gap-0.5 xl:flex">
                {LINKS.map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={path.startsWith(href) ? "page" : undefined}
                    className="inline-flex min-h-10 items-center rounded-full px-3.5 text-body font-semibold text-ink-700 transition-colors hover:bg-surface-100 hover:text-ink-900 aria-[current=page]:text-ink-900 aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              {!onGenie && (
                <button
                  type="button"
                  onClick={() => openGenie()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink-900 px-3 text-meta font-semibold text-white transition-colors hover:bg-ink-700 sm:px-4"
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
              <Link href="/login" className="inline-flex min-h-10 items-center rounded-full px-4 text-body font-semibold text-ink-900 hover:bg-surface-100">
                Sign in
              </Link>
              <Link href="/signup" className="inline-flex min-h-10 items-center rounded-full bg-brand-600 px-4 text-body font-semibold text-white hover:bg-brand-700">
                Sign up
              </Link>
            </>
          ) : null}
        </div>
      </div>
      {me && <CartDrawer />}
      {me && !onGenie && <GeniePanel me={me} />}
    </header>
  );
}
