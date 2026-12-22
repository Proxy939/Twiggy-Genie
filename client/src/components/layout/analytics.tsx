"use client";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
/** Vercel Analytics without group-order join tokens: they sit in /join/<token> and in ?next=. */
export function Analytics() {
  return (
    <VercelAnalytics
      beforeSend={(e) => ({
        ...e,
        url: e.url.replace(/\/join\/[^/?#]+/, "/join/[token]").replace(/([?&]next=)[^&#]*/, "$1[redacted]"),
      })}
    />
  );
}
