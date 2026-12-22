import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import { cuisinePhoto } from "@/lib/images";
import { CUISINES } from "@/lib/utils/format";

/** The 8 backend cuisines: one row from lg, 4 columns at md, a scrolling row on phones. */
export function CuisineTiles() {
  return (
    <nav aria-label="Cuisines">
      <ul className="no-scrollbar -mx-gutter flex gap-3 overflow-x-auto px-gutter md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 lg:grid-cols-8">
        {CUISINES.map((c) => (
          <li key={c} className="w-36 shrink-0 md:w-auto">
            <Link
              href={`/restaurants?cuisine=${encodeURIComponent(c)}`}
              className="group relative isolate block aspect-square overflow-hidden rounded-card border-2 border-ink-900 bg-surface-100 shadow-btn transition-transform hover:-translate-y-1"
            >
              <Photo
                src={cuisinePhoto(c)}
                alt=""
                sizes="(min-width: 1024px) 12vw, (min-width: 768px) 25vw, 9rem"
                className="absolute! inset-0 -z-10 [&_img]:transition-transform [&_img]:duration-300 [&_img]:ease-out-soft group-hover:[&_img]:scale-[1.06]"
              />
              <span className="absolute inset-x-0 bottom-0 border-t-2 border-ink-900 bg-white/95 px-2.5 py-2 text-center font-display text-meta uppercase tracking-wide text-ink-900">
                {c}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
