"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { MapPinIcon } from "@/components/ui/icons";
import { logout, setToken } from "@/lib/api/client";
import type { Me } from "@/types/api";

const LINKS = [
  ["/", "Chat"],
  ["/restaurants", "Restaurants"],
  ["/profile", "Profile"],
] as const;

/** Shared sticky top bar: brand mark, active delivery city, primary nav pills, and right-side actions. */
export function Nav({ me, children }: { me: Me | null | undefined; children?: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    await logout().catch(() => {}); // token is dropped locally either way
    setToken(null);
    router.replace("/login");
  }
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <header className="sticky top-0 z-20 border-b border-line-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.02em] text-ink-900">
          <span aria-hidden className="inline-flex size-7 items-center justify-center rounded-full bg-brand-600 text-[13px] font-bold text-white">
            T
          </span>
          <span>Twiggy Genie</span>
        </Link>

        {me && (
          <Link
            href="/profile"
            title="Change delivery city or address"
            className="hidden items-center gap-1.5 rounded-full bg-surface-50 px-3 py-1.5 text-sm font-medium text-ink-900 transition-colors hover:bg-surface-100 md:inline-flex"
          >
            <MapPinIcon width={15} height={15} className="text-brand-600" />
            <span className="max-w-44 truncate">{me.profile.address_text ? `${me.profile.address_text}, ${me.profile.city}` : me.profile.city}</span>
          </Link>
        )}

        {me && (
          <nav aria-label="Main" className="flex items-center gap-1 text-[15px] font-medium">
            {LINKS.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className="rounded-full px-3.5 py-1.5 text-ink-600 transition-colors hover:bg-surface-50 hover:text-ink-900 aria-[current=page]:bg-ink-900 aria-[current=page]:text-white"
              >
                {label}
              </Link>
            ))}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2.5 text-sm">
          {children}
          {me ? (
            <button
              type="button"
              onClick={signOut}
              className="min-h-9 rounded-full px-3 font-medium text-ink-600 transition-colors hover:bg-surface-50 hover:text-ink-900"
            >
              Sign out
            </button>
          ) : me === null && path !== "/login" && path !== "/signup" ? (
            <div className="flex items-center gap-2">
              <Link href="/login" className="min-h-9 inline-flex items-center rounded-full px-3.5 font-semibold text-ink-900 hover:bg-surface-50">
                Sign in
              </Link>
              <Link href="/signup" className="min-h-9 inline-flex items-center rounded-full bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700">
                Sign up
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** Shared DoorDash-inspired pill buttons and soft filled inputs. */
export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-600 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-700 active:scale-[0.99] disabled:opacity-55";
export const btnDark =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink-900 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-ink-700 active:scale-[0.99] disabled:opacity-55";
export const btnQuiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface-100 px-4 text-[15px] font-semibold text-ink-900 transition-colors hover:bg-line-200 disabled:opacity-55";
export const field =
  "w-full min-h-11 rounded-xl border border-transparent bg-surface-100 px-3.5 py-2.5 text-[15px] text-ink-900 placeholder:text-ink-500 transition-colors focus:border-ink-900 focus:bg-white focus:outline-none";
