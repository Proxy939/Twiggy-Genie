import { Chat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useSyncExternalStore } from "react";
import { loadReasoning } from "@/lib/ai/reasoning";
import { loadVoiceMode, speak } from "@/lib/ai/voice";
import { API_URL, authHeaders, getChatMessages, listChats } from "@/lib/api/client";
import type { Cart, Order } from "@/types/api";
import { loadCart, setCart } from "./cart";

export type Msg = UIMessage<unknown, { cart: Cart; order: Order; usage: unknown }>;

const CHAT_KEY = "twiggy.chat";

export const textOf = (m: Msg) =>
  m.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("\n");

// One Chat for the whole tab, so the panel and /genie show the same conversation. The server keeps history by id.
let chat: Chat<Msg> | null = null;

function build(id: string, messages?: Msg[]) {
  return new Chat<Msg>({
    id,
    messages,
    transport: new DefaultChatTransport<Msg>({
      api: `${API_URL}/api/chat`,
      headers: () => authHeaders(),
      body: () => ({ reasoning: loadReasoning() }),
    }),
    onData: (part) => {
      if (part.type === "data-cart") setCart(part.data as Cart);
      if (part.type === "data-order") loadCart(); // placing empties the cart
    },
    onFinish: ({ message }) => {
      const mode = loadVoiceMode();
      if (mode !== "off") speak(textOf(message), mode);
    },
  });
}

/** Browser only: reads localStorage. */
export const getChat = () => (chat ??= build(localStorage.getItem(CHAT_KEY) ?? crypto.randomUUID()));

let state = { open: false, prefill: "" };
const listeners = new Set<() => void>();
function set(next: Partial<typeof state>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const SERVER = { open: false, prefill: "" };

// Only explicit switches save the id; the lazy chat getChat() builds is found again as the latest chat.
function swap(next: Chat<Msg> | null) {
  chat?.stop();
  chat = next;
  if (next) localStorage.setItem(CHAT_KEY, next.id);
  set({});
}

export const newChat = () => swap(build(crypto.randomUUID()));

/** Opens one of the user's stored chats with its messages. Rejects if it isn't theirs. */
export const openChat = async (id: string) => swap(build(id, await getChatMessages<Msg>(id)));

let resumed: Promise<void> | null = null;
/**
 * Once per sign-in: reload the chat in localStorage if it is this user's, else their latest one.
 * Leaves a chat alone that already has messages (the user typed before history arrived).
 */
export const resumeChat = () =>
  (resumed ??= (async () => {
    let id = localStorage.getItem(CHAT_KEY);
    let messages = id ? await getChatMessages<Msg>(id).catch(() => null) : null;
    if (!messages) {
      const [latest] = await listChats(1);
      if (!latest) return;
      id = latest.id;
      messages = await getChatMessages<Msg>(id);
    }
    if (!getChat().messages.length) swap(build(id!, messages));
  })().catch(() => {})); // shortcut: history that fails to load leaves a fresh chat, no retry

/** Sign-out: forget the chat and its id, so the next account starts from its own history. */
export function resetChat() {
  swap(null);
  resumed = null;
  localStorage.removeItem(CHAT_KEY);
}

/** Puts text in the composer of whichever Genie chat is mounted. */
export const prefillGenie = (text: string) => set({ prefill: text });
export const clearPrefill = () => state.prefill && set({ prefill: "" });

/** Opens the panel; on /genie the page chat is already there, so it only prefills. */
export const openGenie = (prefill = "") => set({ open: location.pathname !== "/genie", prefill });
export const closeGenie = () => set({ open: false });

export const useGenie = () => useSyncExternalStore(subscribe, () => state, () => SERVER);
