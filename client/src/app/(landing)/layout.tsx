import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { API_URL } from "@/lib/api/client";
import { LandingBootstrap } from "@/components/landing/landing-bootstrap";
import { LANDING_SVG_SPRITE } from "@/components/landing/svg-sprite";

export const metadata: Metadata = {
  title: {
    default: "Twiggy Genie | Order Food Faster with AI",
    template: "%s | Twiggy Genie",
  },
  description:
    "Order food by chatting with Genie or browsing open restaurants in your city. Diet and allergy safe, live delivery tracking, zero guesswork.",
  icons: [{ url: "/landing/images/favicon.svg", type: "image/svg+xml" }],
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function LandingLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="lenis" suppressHydrationWarning>
      <head>
        {/* Wake the free-tier backend (and its database) before any app JS loads. no-cors: fire and forget. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `fetch(${JSON.stringify(API_URL + "/api/health/ready")},{mode:"no-cors",cache:"no-store"}).catch(function(){})`,
          }}
        />
        <link rel="stylesheet" id="twiggy-landing-css" href="/landing/css/main.css?v=2" media="all" />
        <link rel="icon" href="/landing/images/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="home page" suppressHydrationWarning>
        {children}
        <div
          id="twiggy-svg-sprite"
          style={{ display: "none" }}
          dangerouslySetInnerHTML={{ __html: LANDING_SVG_SPRITE }}
        />
        <LandingBootstrap />
        <Analytics />
      </body>
    </html>
  );
}
