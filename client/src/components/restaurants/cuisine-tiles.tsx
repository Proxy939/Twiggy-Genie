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
              className="group relative isolate block aspect-square overflow-hidden rounded-card bg-surface-100"
            >
              <Photo
                src={cuisinePhoto(c)}
                alt=""
                sizes="(min-width: 1024px) 12vw, (min-width: 768px) 25vw, 9rem"
                className="absolute! inset-0 -z-10 [&_img]:transition-transform [&_img]:duration-300 [&_img]:ease-out-soft group-hover:[&_img]:scale-[1.04]"
              />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-white via-white/90 to-white/0 px-3 pb-2.5 pt-8 text-body font-bold text-ink-900">
                {c}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
