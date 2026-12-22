"use client";
import { useChat } from "@ai-sdk/react";
import { useState } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { GenieChat } from "@/components/chat/genie-chat";
import { ProfileChips, PromptButtons } from "@/components/chat/genie-intro";
import { PastChats } from "@/components/chat/past-chats";
import { AppHeader } from "@/components/layout/app-header";
import { card } from "@/components/ui/styles";
import { VoiceToggle } from "@/components/voice/voice-toggle";
import { useMe } from "@/hooks/use-me";
import { loadVoiceMode, saveVoiceMode, stopSpeaking, type VoiceMode } from "@/lib/ai/voice";
import { getChat, newChat, useGenie } from "@/stores/genie";
import type { Me } from "@/types/api";

const pageBtn =
  "rounded-full border-2 border-ink-900 bg-white px-3.5 py-1.5 text-meta font-bold text-ink-900 shadow-btn transition-all hover:-translate-y-0.5 hover:bg-surface-50 aria-expanded:bg-ink-900 aria-expanded:text-white";

export default function GeniePage() {
  const [me] = useMe(false);
  // The chat reads localStorage, so it renders only in the browser, once we know who is signed in.
  return me === undefined ? (
    <div className="flex min-h-dvh items-center justify-center bg-cream text-meta font-semibold text-ink-600">Loading…</div>
  ) : (
    <GenieScreen me={me} />
  );
}

function GenieScreen({ me }: { me: Me | null }) {
  useGenie(); // re-render when the shared chat is swapped (new, past or resumed chat)
  const { messages } = useChat({ chat: getChat() });
  const [voice, setVoice] = useState<VoiceMode>(loadVoiceMode);
  // xl: details, conversation, cart. lg: conversation and cart. Below lg the cart is in the header drawer.
  const grid = me ? "lg:grid-cols-[minmax(0,1fr)_var(--container-cart)] xl:grid-cols-[18rem_minmax(0,1fr)_var(--container-cart)]" : "";

  return (
    <div className="flex h-dvh flex-col bg-cream">
      <AppHeader me={me} />
      <main className="page-container flex min-h-0 w-full flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 py-4">
          <h1 className="text-heading font-bold text-ink-900">Order with Genie</h1>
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
            {me && <PastChats className={pageBtn} />}
            {messages.length > 0 && (
              <button type="button" onClick={newChat} className={pageBtn}>
                New chat
              </button>
            )}
          </div>
        </div>

        <div className={`grid min-h-0 flex-1 grid-rows-1 gap-6 pb-4 ${grid}`}>
          {me && (
            <aside aria-label="Your details" className="hidden min-h-0 flex-col gap-4 overflow-y-auto pb-1 xl:flex">
              <section className={`${card} flex flex-col gap-3 bg-white p-5`}>
                <h2 className="text-subhead font-bold text-ink-900">Your details</h2>
                <p className="text-meta text-ink-600">Genie uses these when it searches and fills your cart.</p>
                <ProfileChips me={me} />
              </section>
              <section className={`${card} flex flex-col gap-3 bg-sky-50 p-5`}>
                <h2 className="text-subhead font-bold text-ink-900">Try asking</h2>
                <PromptButtons />
              </section>
            </aside>
          )}
          <GenieChat me={me} variant="page" />
          {me && <CartPanel showCheckout className={`${card} hidden min-h-0 bg-white p-5 lg:flex`} />}
        </div>
      </main>
    </div>
  );
}
