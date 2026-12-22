import type { ReactNode } from "react";
import { InfoIcon } from "@/components/ui/icons";

const TONE = {
  info: "bg-surface-50 text-ink-700",
  warn: "bg-warn-50 text-warn-700",
  error: "bg-chilli-50 text-chilli-700",
};

export function InlineAlert({ tone = "info", children, action }: { tone?: keyof typeof TONE; children: ReactNode; action?: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-thumb px-3.5 py-2.5 text-meta font-medium ${TONE[tone]}`}
    >
      <InfoIcon width={16} height={16} className="shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-line-300 bg-white p-5">
      <p className="text-body font-semibold text-ink-900">{title}</p>
      {body && <p className="text-meta text-ink-600">{body}</p>}
      {action}
    </div>
  );
}
