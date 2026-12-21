"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { logout, setToken } from "@/lib/api/client";
import type { Me } from "@/types/api";

const LINKS = [
  ["/", "Chat"],
  ["/restaurants", "Restaurants"],
  ["/profile", "Profile"],
] as const;

/** Top bar shared by every signed-in page. `children` go on the right (e.g. the voice toggle). */
export function Nav({ me, children }: { me: Me | null | undefined; children?: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    await logout().catch(() => {}); // the token is dropped locally either way
    setToken(null);
    router.replace("/login");
  }
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-neutral-200 px-4 py-2.5">
      <Link href="/" className="font-semibold">
        Twiggy Genie
      </Link>
      {me && (
        <nav aria-label="Main" className="flex gap-4 text-[15px] font-medium">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="text-neutral-600 hover:text-neutral-900 aria-[current=page]:text-neutral-900 aria-[current=page]:underline aria-[current=page]:underline-offset-4"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      <div className="ml-auto flex items-center gap-3 text-sm">
        {children}
        {me && (
          <button onClick={signOut} className="text-neutral-600 hover:text-neutral-900">
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}

export const btn =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-leaf-700 px-4 text-[15px] font-semibold text-white hover:bg-leaf-600 disabled:opacity-60";
export const btnQuiet =
  "inline-flex min-h-10 items-center justify-center rounded-lg border border-neutral-300 px-4 text-[15px] font-medium hover:bg-neutral-50 disabled:opacity-60";
export const field =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[15px] focus:border-leaf-700";
