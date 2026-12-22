import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/styles/font.css"; // Instrument Sans, SIL OFL (see styles/OFL.txt)
import "@/styles/globals.css";
import "@/lib/transitions/ui-generation.css";
import "@/lib/transitions/text-image-generation.css";
import { Analytics } from "@/components/layout/analytics";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "Twiggy Genie",
  description: "Order food by chatting with Genie or browsing open restaurants in your city.",
  icons: [{ url: "/landing/images/favicon.svg", type: "image/svg+xml" }],
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-cream font-sans text-ink-900 antialiased">
        {children}
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
