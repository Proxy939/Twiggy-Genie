import Link from "next/link";
import { Photo } from "@/components/ui/photo";

/** Sign in / Sign up switch above both forms. */
export function AuthTabs({ active }: { active: "login" | "signup" }) {
  const tab = "rounded-full px-5 py-1.5";
  const on = `${tab} bg-ink-900 text-white`;
  const off = `${tab} text-ink-600 hover:text-ink-900`;
  return (
    <div className="flex justify-center lg:justify-start">
      <div className="inline-flex rounded-full bg-surface-100 p-1 text-meta font-semibold">
        {active === "login" ? <span className={on}>Sign in</span> : <Link href="/login" className={off}>Sign in</Link>}
        {active === "signup" ? <span className={on}>Sign up</span> : <Link href="/signup" className={off}>Sign up</Link>}
      </div>
    </div>
  );
}

/** Food photo beside the sign-in and sign-up forms at lg+, with one line of copy. Hidden below lg. */
export function AuthPhoto({ src, text }: { src: string; text: string }) {
  return (
    <div className="relative isolate hidden self-start overflow-hidden rounded-banner bg-ink-900 lg:sticky lg:top-[calc(var(--spacing-header)+2rem)] lg:col-span-7 lg:flex lg:h-[calc(100dvh-var(--spacing-header)-4rem)] lg:items-end">
      <Photo src={src} alt="" sizes="(min-width: 1024px) 60vw, 1px" priority className="absolute! inset-0 -z-10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-ink-900/80 via-ink-900/20 to-ink-900/0" />
      <p className="max-w-lg p-8 text-heading font-bold text-white xl:p-10">{text}</p>
    </div>
  );
}
