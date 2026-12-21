import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@/styles/font.css"; // Public Sans, SIL OFL (see styles/OFL.txt)
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Twiggy Genie",
  description: "Order food by chatting with Genie.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-white font-sans text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
