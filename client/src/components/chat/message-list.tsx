"use client";
import { getToolName, isToolUIPart } from "ai";
import Link from "next/link";
import { ConfirmCard } from "@/components/checkout/confirm-card";
import { OrderStatus } from "@/components/tracking/order-status";
import { SparkIcon, VolumeIcon } from "@/components/ui/icons";
import { btn } from "@/components/ui/styles";
import { loadVoiceMode, speak } from "@/lib/ai/voice";
import { textOf, type Msg } from "@/stores/genie";
import type { Preview, SearchOut } from "@/types/api";
import { RecCards } from "./rec-cards";
import { ToolStep } from "./tool-step";

/** Server errors arrive as the JSON body text. */
function errorOf(e: Error): { code?: string; message: string } {
  try {
    const body = JSON.parse(e.message);
    if (body?.error?.message) return body.error;
  } catch {}
  return { message: "Genie couldn't answer. Check your connection and send the message again." };
}

function GenieUnavailable() {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-card border-2 border-ink-900 bg-surface-50 p-4 shadow-card">
      <p className="text-body text-ink-900">
        Genie isn&apos;t set up on this server yet. You can still browse restaurants and order from a menu.
      </p>
      <Link href="/restaurants" className={btn}>
        Browse restaurants
      </Link>
    </div>
  );
}

function SpeakerButton({ text }: { text: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const mode = loadVoiceMode();
        speak(text, mode === "off" ? "browser" : mode);
      }}
      className="inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-meta font-medium text-ink-600 transition-colors hover:bg-surface-100 hover:text-ink-900"
    >
      <VolumeIcon width={14} height={14} />
      Read aloud
    </button>
  );
}

/** Bubbles, tool steps, the order summary card and the placed-order card, in stream order. */
export function MessageList({
  messages,
  busy,
  submitted,
  error,
  city,
  phone,
  onPhone,
  onSend,
  onEdit,
}: {
  messages: Msg[];
  busy: boolean;
  submitted: boolean;
  error: Error | undefined;
  city: string;
  phone: string | null;
  onPhone: (phone: string | null) => void;
  onSend: (text: string) => void;
  onEdit: () => void;
}) {
  // Only the newest summary, in the newest reply, gets live buttons.
  const last = messages.at(-1);
  const lastPreview = last?.role === "assistant" ? last.parts.findLast((p) => p.type === "tool-preview_order") : undefined;
  // Only the newest placed-order card shows the map, so long chats keep few WebGL contexts.
  const lastOrder = messages.flatMap((m) => m.parts).findLast((p) => p.type === "data-order");
  const err = error && errorOf(error);

  return (
    <>
      {messages.map((m) =>
        m.role === "user" ? (
          <p key={m.id} className="max-w-[85%] self-end rounded-banner rounded-br-sm border-2 border-ink-900 bg-brand-500 px-4 py-2.5 text-body font-semibold text-ink-900 shadow-btn">
            {textOf(m)}
          </p>
        ) : (
          <article key={m.id} className="flex flex-col gap-2.5" aria-label="Genie">
            {m.parts.map((p, i) => {
              if (p.type === "text") {
                return (
                  <p key={i} className="whitespace-pre-wrap text-body text-ink-900">
                    {p.text}
                  </p>
                );
              }
              if (isToolUIPart(p)) {
                const step = (
                  <ToolStep
                    key={p.toolCallId}
                    city={city}
                    step={{ name: getToolName(p), state: p.state, input: p.input, output: p.output, errorText: p.errorText }}
                  />
                );
                if (p.type === "tool-search_restaurants" && p.state === "output-available") {
                  const found = p.output as (SearchOut & { error?: unknown }) | undefined;
                  if (!found || found.error || !found.top_pick) return step;
                  return [step, <RecCards key={`${p.toolCallId}-recs`} top={found.top_pick} alternatives={found.alternatives ?? []} partial={!found.results?.length} />];
                }
                const out = p.output as (Preview & { error?: unknown }) | undefined;
                if (p.type !== "tool-preview_order" || p.state !== "output-available" || !out || out.error) return step;
                return [
                  step,
                  <ConfirmCard
                    key={`${p.toolCallId}-card`}
                    preview={out}
                    phone={phone}
                    onPhone={onPhone}
                    active={p === lastPreview && !busy}
                    onConfirm={() => onSend("Place the order")}
                    onEdit={onEdit}
                  />,
                ];
              }
              if (p.type === "data-order") return <OrderStatus key={i} order={p.data} showMap={p === lastOrder} />;
              return null;
            })}
            {!(m === last && busy) && textOf(m) && <SpeakerButton text={textOf(m)} />}
          </article>
        ),
      )}

      {submitted && (
        <p className="inline-flex items-center gap-2 text-meta font-medium text-ink-600">
          <SparkIcon width={15} height={15} className="animate-pulse text-saffron-500" />
          Genie is thinking…
        </p>
      )}
      {err &&
        (err.code === "E_AI_NOT_CONFIGURED" ? (
          <GenieUnavailable />
        ) : (
          <p role="alert" className="rounded-thumb bg-chilli-50 px-3.5 py-2.5 text-meta font-medium text-chilli-700">
            {err.message}
          </p>
        ))}
    </>
  );
}
