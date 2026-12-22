import Link from "next/link";
import { Photo } from "@/components/ui/photo";

/** Sign in / Sign up switch above both forms. */
export function AuthTabs({ active }: { active: "login" | "signup" }) {
  const tab = "rounded-full px-5 py-1.5 font-display uppercase tracking-wide transition-colors";
  const on = `${tab} border-2 border-ink-900 bg-sky-500 text-white`;
  const off = `${tab} border-2 border-transparent text-ink-700 hover:text-ink-900`;
  return (
    <div className="flex justify-center lg:justify-start">
      <div className="inline-flex rounded-full border-2 border-ink-900 bg-white p-1 text-meta shadow-btn">
        {active === "login" ? <span className={on}>Sign in</span> : <Link href="/login" className={off}>Sign in</Link>}
        {active === "signup" ? <span className={on}>Sign up</span> : <Link href="/signup" className={off}>Sign up</Link>}
      </div>
    </div>
  );
}

/** Food photo beside the sign-in and sign-up forms at lg+, framed like the landing page. Hidden below lg. */
export function AuthPhoto({ src, text }: { src: string; text: string }) {
  return (
    <div className="relative isolate hidden self-start overflow-hidden rounded-banner border-3 border-ink-900 bg-ink-900 shadow-card-lg lg:sticky lg:top-[calc(var(--spacing-header)+2rem)] lg:col-span-7 lg:flex lg:h-[calc(100dvh-var(--spacing-header)-4rem)] lg:items-end">
      <Photo src={src} alt="" sizes="(min-width: 1024px) 60vw, 1px" priority className="absolute! inset-0 -z-10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-ink-900/85 via-ink-900/25 to-ink-900/0" />
      <div className="m-6 max-w-lg rounded-card border-2 border-ink-900 bg-white/90 px-6 py-4 shadow-card backdrop-blur-md xl:m-8">
        <p className="font-display text-heading text-ink-900">{text}</p>
      </div>
    </div>
  );
}
