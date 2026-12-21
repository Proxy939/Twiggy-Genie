"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, type UIMessage } from "ai";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { ConfirmCard } from "@/components/checkout/confirm-card";
import { OrderStatus } from "@/components/tracking/order-status";
import { MapPinIcon, SendIcon, SparkIcon, VolumeIcon } from "@/components/ui/icons";
import { btn, btnQuiet, Nav } from "@/components/ui/nav";
import { MicButton } from "@/components/voice/mic-button";
import { VoiceToggle } from "@/components/voice/voice-toggle";
import { loadVoiceMode, saveVoiceMode, speak, stopSpeaking, type VoiceMode } from "@/lib/ai/voice";
import { API_URL, authHeaders, getCart } from "@/lib/api/client";
import { allergenLabel, dietLabel, rupees } from "@/lib/utils/format";
import type { Cart, Me, Order, Preview } from "@/types/api";
import { ToolStep } from "./tool-step";

type Msg = UIMessage<unknown, { cart: Cart; order: Order; usage: unknown }>;

const EXAMPLE = "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian";
const QUICK_PROMPTS = [
  "Quick South Indian under ₹250",
  "Biryani arriving within 35 minutes",
];
const CHAT_KEY = "twiggy.chat";

const textOf = (m: Msg) =>
  m.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("\n");

/** Server errors arrive as the JSON body text: show the server's own message. */
function errorText(e: Error) {
  try {
    return JSON.parse(e.message).error.message as string;
  } catch {
    return "Genie couldn't answer. Check your connection and send the message again.";
  }
}

function SpeakerButton({ text, mode }: { text: string; mode: VoiceMode }) {
  return (
    <button
      type="button"
      onClick={() => speak(text, mode === "off" ? "browser" : mode)}
      className="inline-flex self-start items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-ink-600 transition-colors hover:bg-surface-100 hover:text-ink-900"
    >
      <VolumeIcon width={14} height={14} />
      Read aloud
    </button>
  );
}

export function Chat({ me }: { me: Me | null }) {
  const [chatId, setChatId] = useState(() => localStorage.getItem(CHAT_KEY) ?? crypto.randomUUID());
  const [cart, setCart] = useState<Cart | null>(null);
  const [voice, setVoice] = useState<VoiceMode>(loadVoiceMode);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  useEffect(() => localStorage.setItem(CHAT_KEY, chatId), [chatId]);
  useEffect(() => {
    if (me) getCart().then(setCart).catch(() => {});
  }, [me]);

  const transport = useMemo(
    () => new DefaultChatTransport<Msg>({ api: `${API_URL}/api/chat`, headers: () => authHeaders() }),
    [],
  );
  const { messages, sendMessage, status, error, stop, setMessages } = useChat<Msg>({
    id: chatId,
    transport,
    onData: (part) => {
      if (part.type === "data-cart") setCart(part.data as Cart);
      if (part.type === "data-order") getCart().then(setCart).catch(() => {}); // placing empties the cart
    },
    onFinish: ({ message }) => {
      if (voiceRef.current !== "off") speak(textOf(message), voiceRef.current);
    },
  });

  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    end.current?.scrollIntoView({
      block: "end",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [messages]);

  function send(text: string) {
    const t = text.trim();
    if (!t || busy || !me) return;
    stopSpeaking();
    sendMessage({ text: t });
    setDraft("");
  }

  function newChat() {
    stop();
    setMessages([]);
    setChatId(crypto.randomUUID());
  }

  function usePrompt(text: string) {
    setDraft(text);
    input.current?.focus();
  }

  // Only the newest summary, in the newest reply, gets live buttons.
  const last = messages.at(-1);
  const lastPreview = last?.role === "assistant" ? last.parts.findLast((p) => p.type === "tool-preview_order") : undefined;

  return (
    <div className="flex h-dvh flex-col bg-white">
      <Nav me={me} />

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-line-200 bg-white">
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
              <h1 className="text-[19px] font-bold tracking-[-0.02em] text-ink-900">Order with Genie</h1>
              <div className="flex items-center gap-2">
                {me && (
                  <VoiceToggle
                    mode={voice}
                    onChange={(m) => {
                      setVoice(m);
                      saveVoiceMode(m);
                      if (m === "off") stopSpeaking();
                    }}
                  />
                )}
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={newChat}
                    className="rounded-full bg-surface-100 px-3 py-1.5 text-xs font-semibold text-ink-900 hover:bg-line-200"
                  >
                    New chat
                  </button>
                )}
              </div>
            </div>
          </div>

          <div role="log" aria-live="polite" aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6">
            <div className="mx-auto flex max-w-3xl flex-col gap-5">
              {messages.length === 0 && (
                <div className="flex flex-col gap-4 rounded-2xl border border-line-200 bg-surface-50 p-5 sm:p-6">
                  <div className="flex flex-col gap-1.5">
                    <p className="text-lg font-bold tracking-[-0.015em] text-ink-900">
                      {me ? `What are you in the mood for in ${me.profile.city}?` : "Ask for dinner in plain language."}
                    </p>
                    <p className="text-[15px] leading-relaxed text-ink-700">
                      Genie searches open restaurants in {me ? me.profile.city : "your city"}, checks your diet and allergies, fills
                      your cart, and always asks before placing an order.
                    </p>
                  </div>

                  {me ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-700">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5">
                          <MapPinIcon width={13} height={13} className="text-brand-600" />
                          {me.profile.city}
                        </span>
                        <span className="rounded-full bg-white px-3 py-1.5">{dietLabel(me.profile.diet)}</span>
                        {me.profile.allergens.length > 0 && (
                          <span className="rounded-full bg-white px-3 py-1.5">
                            No {me.profile.allergens.map(allergenLabel).join(", ")}
                          </span>
                        )}
                        {me.profile.default_budget_inr && (
                          <span className="rounded-full bg-white px-3 py-1.5 tabular-nums">
                            Budget {rupees(me.profile.default_budget_inr)}
                          </span>
                        )}
                        <Link href="/profile" className="px-1.5 font-semibold text-brand-600 hover:underline">
                          Edit profile
                        </Link>
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => usePrompt(EXAMPLE)}
                          className="self-start rounded-2xl border border-line-200 bg-white px-4 py-2.5 text-left text-[15px] text-ink-900 transition-colors hover:border-ink-900"
                        >
                          <span className="font-semibold">Try:</span> {EXAMPLE}
                        </button>
                        <div className="flex flex-wrap gap-2">
                          {QUICK_PROMPTS.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => usePrompt(q)}
                              className="rounded-full border border-line-200 bg-white px-3.5 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-ink-900 hover:text-ink-900"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link href="/login" className={btn}>
                        Sign in
                      </Link>
                      <Link href="/signup" className={btnQuiet}>
                        Create account
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {messages.map((m) =>
                m.role === "user" ? (
                  <p
                    key={m.id}
                    className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-ink-900 px-4 py-2.5 text-[15px] leading-relaxed text-white"
                  >
                    {textOf(m)}
                  </p>
                ) : (
                  <article key={m.id} className="flex flex-col gap-2.5" aria-label="Genie">
                    {m.parts.map((p, i) => {
                      if (p.type === "text") {
                        return (
                          <p key={i} className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-900">
                            {p.text}
                          </p>
                        );
                      }
                      if (isToolUIPart(p)) {
                        const step = (
                          <ToolStep
                            key={p.toolCallId}
                            city={me?.profile.city ?? ""}
                            step={{ name: getToolName(p), state: p.state, input: p.input, output: p.output, errorText: p.errorText }}
                          />
                        );
                        const out = p.output as (Preview & { error?: unknown }) | undefined;
                        if (p.type !== "tool-preview_order" || p.state !== "output-available" || !out || out.error) return step;
                        return [
                          step,
                          <ConfirmCard
                            key={`${p.toolCallId}-card`}
                            preview={out}
                            active={p === lastPreview && !busy}
                            onConfirm={() => send("yes")}
                            onEdit={() => input.current?.focus()}
                          />,
                        ];
                      }
                      if (p.type === "data-order") return <OrderStatus key={i} order={p.data} />;
                      return null;
                    })}
                    {!(m === last && busy) && textOf(m) && <SpeakerButton text={textOf(m)} mode={voice} />}
                  </article>
                ),
              )}

              {status === "submitted" && (
                <p className="inline-flex items-center gap-2 text-sm font-medium text-ink-600">
                  <SparkIcon width={15} height={15} className="animate-pulse text-brand-600" />
                  Genie is thinking…
                </p>
              )}
              {error && (
                <p role="alert" className="rounded-xl bg-chilli-50 px-3.5 py-2.5 text-sm font-medium text-chilli-700">
                  {errorText(error)}
                </p>
              )}
              <div ref={end} />
            </div>
          </div>

          {me && (
            <div className="border-t border-line-200 bg-white px-4 py-3 pb-20 sm:px-6 lg:pb-3.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
                className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-full border border-line-200 bg-surface-50 p-1.5 pl-4 transition-colors focus-within:border-ink-900 focus-within:bg-white"
              >
                <SparkIcon width={17} height={17} className="hidden shrink-0 text-brand-600 sm:block" />
                <label htmlFor="composer" className="sr-only">
                  Message Genie
                </label>
                <input
                  id="composer"
                  ref={input}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask Genie for a dish, cuisine, or budget…"
                  autoComplete="off"
                  className="min-h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink-900 placeholder:text-ink-500 focus:outline-none"
                />
                <MicButton onText={send} disabled={busy} />
                {busy ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="inline-flex min-h-10 items-center rounded-full bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-700"
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                  >
                    <SendIcon width={15} height={15} />
                    <span>Send</span>
                  </button>
                )}
              </form>
            </div>
          )}
        </main>

        <CartPanel
          cart={me ? cart : { restaurant: null, items: [], total_inr: 0, eta_minutes: null, warnings: [], requires_reconfirmation: false }}
          onChange={me ? setCart : undefined}
        />
      </div>
    </div>
  );
}
