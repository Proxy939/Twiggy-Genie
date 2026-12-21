"use client";
import { Chat } from "@/components/chat/chat";
import { useMe } from "@/hooks/use-me";

export default function Home() {
  const [me] = useMe(false);
  // Chat reads localStorage, so it renders only in the browser, once we know who is signed in.
  return me === undefined ? (
    <div className="flex min-h-dvh items-center justify-center bg-white text-sm font-medium text-ink-600">Loading…</div>
  ) : (
    <Chat me={me} />
  );
}
