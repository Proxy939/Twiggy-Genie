"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, type UIMessage } from "ai";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { ConfirmCard } from "@/components/checkout/confirm-card";
import { OrderStatus } from "@/components/tracking/order-status";
import { MicButton } from "@/components/voice/mic-button";
import { VoiceToggle } from "@/components/voice/voice-toggle";
import { btn, btnQuiet, Nav } from "@/components/ui/nav";
import { speak, loadVoiceMode, saveVoiceMode, stopSpeaking, type VoiceMode } from "@/lib/ai/voice";
import { API_URL, authHeaders, getCart } from "@/lib/api/client";
import type { Cart, Me, Order, Preview } from "@/types/api";
import { ToolStep } from "./tool-step";

type Msg = UIMessage<unknown, { cart: Cart; order: Order; usage: unknown }>;

const EXAMPLE = "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian";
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
      className="self-start text-sm text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
    >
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
    end.current?.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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

  // Only the newest summary, in the newest reply, gets live buttons.
  const last = messages.at(-1);
  const lastPreview = last?.role === "assistant" ? last.parts.findLast((p) => p.type === "tool-preview_order") : undefined;

  return (
    <div className="flex h-dvh flex-col">
      <Nav me={me}>
        {me && <VoiceToggle
          mode={voice}
          onChange={(m) => {
            setVoice(m);
            saveVoiceMode(m);
            if (m === "off") stopSpeaking();
          }}
        />}
      </Nav>
      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto flex w-[calc(100%-2rem)] max-w-2xl items-center justify-between gap-3 pt-3">
            <h1 className="text-lg font-semibold">Order with Genie</h1>
            {messages.length > 0 && (
              <button onClick={newChat} className="text-sm text-neutral-600 hover:text-neutral-900">
                New chat
              </button>
            )}
          </div>
          <div role="log" aria-live="polite" aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <div className="mx-auto flex max-w-2xl flex-col gap-4">
              {messages.length === 0 && (
                <div className="flex flex-col gap-2 text-neutral-700">
                  <p>
                    Tell Genie what you feel like eating. It searches restaurants in{" "}
                    {me ? me.profile.city : "your city"}, fills the cart and asks before placing anything.
                  </p>
                  {me && (
                    <button
                      type="button"
                      onClick={() => setDraft(EXAMPLE)}
                      className="self-start rounded-lg border border-neutral-300 px-3 py-2 text-left text-[15px] hover:bg-neutral-50"
                    >
                      Example: {EXAMPLE}
                    </button>
                  )}
                </div>
              )}
              {messages.map((m) =>
                m.role === "user" ? (
                  <p key={m.id} className="self-end rounded-2xl rounded-br-sm bg-neutral-900 px-4 py-2 text-white">
                    {textOf(m)}
                  </p>
                ) : (
                  <article key={m.id} className="flex flex-col gap-2" aria-label="Genie">
                    {m.parts.map((p, i) => {
                      if (p.type === "text") return <p key={i} className="whitespace-pre-wrap">{p.text}</p>;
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
              {status === "submitted" && <p className="text-neutral-600">Genie is thinking…</p>}
              {error && (
                <p role="alert" className="rounded-md bg-chilli-50 px-3 py-2 text-chilli-700">
                  {errorText(error)}
                </p>
              )}
              <div ref={end} />
            </div>
          </div>
          <div className="border-t border-neutral-200 px-4 py-3 pb-16 lg:pb-3">
            {me ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
                className="mx-auto flex max-w-2xl flex-wrap gap-2"
              >
                <label htmlFor="composer" className="sr-only">
                  Message Genie
                </label>
                <input
                  id="composer"
                  ref={input}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="What would you like to eat?"
                  autoComplete="off"
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 text-base focus:border-leaf-700"
                />
                <MicButton onText={send} disabled={busy} />
                {busy ? (
                  <button type="button" onClick={stop} className="min-h-11 rounded-lg border border-neutral-300 px-4 font-medium">
                    Stop
                  </button>
                ) : (
                  <button type="submit" className="min-h-11 rounded-lg bg-leaf-700 px-4 font-semibold text-white hover:bg-leaf-600">
                    Send
                  </button>
                )}
              </form>
            ) : (
              <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2">
                <p className="basis-full text-neutral-700">Sign in to order. Genie uses the diet, allergies and city from your profile.</p>
                <Link href="/login" className={btn}>
                  Sign in
                </Link>
                <Link href="/signup" className={btnQuiet}>
                  Create account
                </Link>
              </div>
            )}
          </div>
        </main>
        <CartPanel cart={me ? cart : { restaurant: null, items: [], total_inr: 0, eta_minutes: null, warnings: [], requires_reconfirmation: false }} />
      </div>
    </div>
  );
}
