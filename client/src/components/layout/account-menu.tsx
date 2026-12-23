"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { popoverPanel } from "@/components/ui/styles";
import { useDismiss } from "@/hooks/use-dismiss";
import { logout, setToken } from "@/lib/api/client";
import { clearRecent } from "@/lib/utils/recent";
import { setCart } from "@/stores/cart";
import { resetChat } from "@/stores/genie";
import type { Me } from "@/types/api";

const item = "flex min-h-10 w-full items-center rounded-thumb px-3 text-left text-body font-medium text-ink-900 hover:bg-surface-100";

export function AccountMenu({ me }: { me: Me }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const who = me.profile.name || me.email || "Your account";

  async function signOut() {
    await logout().catch(() => {}); // token is dropped locally either way
    setToken(null);
    setCart(null);
    resetChat(); // the Chat lives for the tab; the next account must not see this conversation
    clearRecent();
    router.replace("/login");
  }

  const links: [string, string, string?][] = [
    ["/profile", "Profile"],
    ["/orders", "Orders"],
    ["/profile#mcp", "Connect via MCP (Claude, Cursor)"],
    ["/home", "Home", "xl:hidden"],
    ["/restaurants", "Restaurants", "xl:hidden"],
    ["/genie", "Genie", "xl:hidden"],
  ];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen(!open)}
        className="inline-flex size-10 items-center justify-center rounded-full bg-ink-900 text-body font-bold text-white transition-colors hover:bg-ink-700"
      >
        {who.charAt(0).toUpperCase()}
      </button>
      {open && (
        <nav aria-label="Account" className={`${popoverPanel} absolute right-0 top-full z-40 mt-2 flex w-60 flex-col p-1.5`}>
          <p className="truncate px-3 pt-2 pb-2.5 text-meta text-ink-600">{who}</p>
          {links.map(([href, label, cls]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={`${item} ${cls ?? ""}`}>
              {label}
            </Link>
          ))}
          <div className="my-1 border-t border-line-200" />
          <button type="button" onClick={signOut} className={item}>
            Sign out
          </button>
        </nav>
      )}
    </div>
  );
}
