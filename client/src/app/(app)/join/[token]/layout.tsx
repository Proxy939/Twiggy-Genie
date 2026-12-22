import type { Metadata } from "next";
import type { ReactNode } from "react";
// The join token is in this URL: don't send it to other sites as a Referer.
export const metadata: Metadata = { referrer: "no-referrer" };
export default function JoinLayout({ children }: { children: ReactNode }) {
  return children;
}
