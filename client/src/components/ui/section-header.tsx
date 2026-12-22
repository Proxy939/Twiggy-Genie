import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";

export function SectionHeader({
  title,
  description,
  href,
  actions,
}: {
  title: string;
  description?: string;
  href?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-heading text-ink-900">{title}</h2>
        {description && <p className="mt-0.5 text-body text-ink-600">{description}</p>}
      </div>
      {(actions || href) && (
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {href && (
            <Link
              href={href}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-4 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-sky-50"
            >
              See all<span className="sr-only">: {title}</span>
              <ArrowRightIcon width={15} height={15} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
