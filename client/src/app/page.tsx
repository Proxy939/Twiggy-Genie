"use client";
import { Chat } from "@/components/chat/chat";
import { useMe } from "@/hooks/use-me";

export default function Home() {
  const [me] = useMe(false);
  // Chat reads localStorage, so it renders only in the browser, once we know who is signed in.
  return me === undefined ? <p className="p-4 text-neutral-600">Loading…</p> : <Chat me={me} />;
}
