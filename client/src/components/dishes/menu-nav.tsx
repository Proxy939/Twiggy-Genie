"use client";
import { useEffect, useRef, useState } from "react";
import { chip } from "@/components/ui/styles";

type Group = { id: string; name: string; count: number };

/** Menu sections as anchor links (#g-{id}) with scroll-spy. "rail" is the sticky left column, "chips" the sticky row. */
export function MenuNav({ groups, layout, className = "" }: { groups: Group[]; layout: "rail" | "chips"; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(groups[0]?.id);
  const ids = groups.map((g) => g.id).join(" ");

  useEffect(() => {
    const nav = ref.current;
    if (!nav || !ids) return;
    // Sections count as current once they reach the bottom of the sticky header (plus the chip row itself).
    const top = (document.querySelector("header")?.offsetHeight ?? 0) + (layout === "chips" ? nav.offsetHeight : 0);
    const list = ids.split(" ");
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id));
        // The last one in the band: the previous section's tail can still be under the header.
        const current = list.findLast((id) => seen.has(`g-${id}`));
        if (current) setActive(current);
      },
      { rootMargin: `-${top + 8}px 0px -50% 0px` },
    );
    for (const id of list) {
      const el = document.getElementById(`g-${id}`);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [ids, layout]);

  const current = groups.some((g) => g.id === active) ? active : groups[0]?.id;

  if (layout === "chips")
    return (
      <nav ref={ref} aria-label="Menu" className={`sticky top-header z-10 border-y-2 border-ink-900 bg-cream/95 py-3 backdrop-blur-sm ${className}`}>
        <ul className="no-scrollbar flex gap-2 overflow-x-auto">
          {groups.map((g) => (
            <li key={g.id}>
              <a
                href={`#g-${g.id}`}
                aria-current={g.id === current ? "true" : undefined}
                onClick={() => setActive(g.id)}
                className={`${chip} whitespace-nowrap aria-[current=true]:bg-ink-900 aria-[current=true]:text-white`}
              >
                {g.name}
                <span className="font-normal tabular-nums opacity-70">{g.count}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );

  return (
    <nav ref={ref} aria-label="Menu" className={`sticky top-[calc(var(--spacing-header)+1rem)] self-start ${className}`}>
      <p className="mb-2 text-subhead font-bold text-ink-900">Menu</p>
      <ul className="flex flex-col">
        {groups.map((g) => (
          <li key={g.id}>
            <a
              href={`#g-${g.id}`}
              aria-current={g.id === current ? "true" : undefined}
              onClick={() => setActive(g.id)}
              className="flex items-baseline justify-between gap-3 border-l-3 border-transparent py-2 pr-2 pl-3 text-body text-ink-600 transition-colors hover:text-ink-900 aria-[current=true]:border-ink-900 aria-[current=true]:font-bold aria-[current=true]:text-ink-900"
            >
              <span className="min-w-0">{g.name}</span>
              <span className="text-meta font-normal tabular-nums text-ink-500">{g.count}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
