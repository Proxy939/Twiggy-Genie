import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";

export function SectionHeader({ title, description, href }: { title: string; description?: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-heading font-bold text-ink-900">{title}</h2>
        {description && <p className="mt-0.5 text-body text-ink-600">{description}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-4 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-50"
        >
          See all<span className="sr-only">: {title}</span>
          <ArrowRightIcon width={16} height={16} />
        </Link>
      )}
    </div>
  );
}
