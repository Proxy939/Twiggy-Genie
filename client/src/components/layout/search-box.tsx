"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRightIcon, SearchIcon, SparkIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/photo";
import { popoverPanel } from "@/components/ui/styles";
import { useDismiss } from "@/hooks/use-dismiss";
import { searchRestaurants } from "@/lib/api/client";
import { restaurantPhoto } from "@/lib/images";
import { openGenie } from "@/stores/genie";
import type { SearchOut } from "@/types/api";

type Row = { key: string; go: () => void; body: ReactNode };

/** Header typeahead (ARIA combobox): restaurants as you type, plus "Ask Genie" and "See all results". */
export function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<SearchOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const term = q.trim();

  useEffect(() => {
    setActive(-1);
    if (!term) {
      setData(null);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    const timer = setTimeout(() => {
      searchRestaurants({ q: term, limit: "5", open_only: "false" })
        .then((d) => live && setData(d))
        .catch(() => live && setData(null))
        .finally(() => live && setLoading(false));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term]);

  const go = (href: string, keep = false) => () => {
    setOpen(false);
    if (!keep) setQ("");
    router.push(href);
  };
  const all = go(`/restaurants?q=${encodeURIComponent(term)}`, true);

  const rows: Row[] = [
    ...(data?.results ?? []).map((r) => ({
      key: r.id,
      go: go(`/restaurants/${r.id}`),
      body: (
        <>
          <Photo src={restaurantPhoto(r.id, r.cuisine)} alt="" sizes="40px" className="size-10 shrink-0 rounded-thumb" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold text-ink-900">{r.name}</span>
            <span className="block text-meta text-ink-600">
              {r.cuisine} · <span className={r.is_open ? "text-leaf-700" : "text-chilli-700"}>{r.is_open ? "Open" : "Closed"}</span>
            </span>
          </span>
        </>
      ),
    })),
    ...(data?.did_you_mean ?? []).map((r) => ({
      key: `dym-${r.id}`,
      go: go(`/restaurants/${r.id}`),
      body: (
        <span className="text-body text-ink-700">
          Did you mean <span className="font-semibold text-ink-900">{r.name}</span>?
        </span>
      ),
    })),
    {
      key: "genie",
      go: () => {
        setOpen(false);
        setQ("");
        openGenie(term);
      },
      body: (
        <>
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-thumb bg-saffron-50 text-saffron-700">
            <SparkIcon />
          </span>
          <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink-900">Ask Genie: “{term}”</span>
        </>
      ),
    },
    {
      key: "all",
      go: all,
      body: (
        <>
          <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink-900">See all results for “{term}”</span>
          <ArrowRightIcon width={16} height={16} className="shrink-0 text-ink-600" />
        </>
      ),
    },
  ];

  const show = open && term !== "";
  const nothing = data && !loading && !data.results.length && !data.did_you_mean.length;

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      const n = rows.length;
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter" && term) {
      e.preventDefault();
      (rows[active] ?? rows.at(-1)!).go();
    }
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <div className="flex min-h-10 items-center gap-2 rounded-full border-2 border-ink-900/20 bg-cream px-4 transition-all focus-within:border-ink-900 focus-within:bg-white focus-within:shadow-btn">
        <SearchIcon width={18} height={18} className="shrink-0 text-ink-600" />
        <label htmlFor="site-search" className="sr-only">
          Search restaurants and dishes
        </label>
        <input
          id="site-search"
          type="search"
          role="combobox"
          aria-expanded={show}
          aria-controls="site-search-list"
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `site-search-${rows[active]?.key}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Search restaurants or dishes"
          className="min-w-0 flex-1 bg-transparent text-body text-ink-900 placeholder:text-ink-500 focus:outline-none"
        />
      </div>

      {show && (
        <div className={`${popoverPanel} absolute inset-x-0 top-full z-40 mt-2 overflow-hidden py-2`}>
          <p aria-live="polite" className="px-4 py-1 text-meta text-ink-600 empty:hidden">
            {loading ? "Searching…" : nothing ? (data.message ?? `No restaurants match “${term}”.`) : (data?.message ?? "")}
          </p>
          <ul id="site-search-list" role="listbox" aria-label="Suggestions">
            {rows.map((r, i) => (
              <li
                key={r.key}
                id={`site-search-${r.key}`}
                role="option"
                aria-selected={i === active}
                onPointerDown={(e) => e.preventDefault()} // keep focus in the input
                onClick={r.go}
                onPointerMove={() => setActive(i)}
                className="flex cursor-pointer items-center gap-3 px-4 py-2 aria-selected:bg-surface-100"
              >
                {r.body}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
