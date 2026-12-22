import type { ReactNode } from "react";
import { InfoIcon } from "@/components/ui/icons";

const TONE = {
  info: "border-2 border-ink-900 bg-sky-50 text-ink-900",
  warn: "border-2 border-ink-900 bg-warn-50 text-warn-700",
  error: "border-2 border-chilli-700 bg-chilli-50 text-chilli-700",
};

export function InlineAlert({ tone = "info", children, action }: { tone?: keyof typeof TONE; children: ReactNode; action?: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-thumb px-3.5 py-2.5 text-meta font-semibold ${TONE[tone]}`}
    >
      <InfoIcon width={16} height={16} className="shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border-2 border-dashed border-ink-900 bg-white p-6 shadow-card">
      <p className="font-display text-subhead text-ink-900">{title}</p>
      {body && <p className="text-body text-ink-600">{body}</p>}
      {action}
    </div>
  );
}
