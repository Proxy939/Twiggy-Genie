// Shared class recipes. Tokens come from styles/globals.css.

const pill =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-body font-semibold transition-colors active:scale-[0.99] disabled:pointer-events-none disabled:opacity-55 aria-busy:cursor-progress aria-busy:opacity-70";

export const btn = `${pill} bg-brand-600 text-white hover:bg-brand-700`;
export const btnDark = `${pill} bg-ink-900 text-white hover:bg-ink-700`;
export const btnQuiet = `${pill} bg-surface-100 text-ink-900 hover:bg-line-200`;
export const btnText =
  "inline-flex min-h-9 max-md:min-h-11 items-center gap-1.5 rounded-full px-2.5 text-meta font-semibold text-ink-900 underline-offset-2 hover:underline disabled:opacity-55";
export const iconBtn =
  "inline-flex size-10 max-md:size-11 shrink-0 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-surface-100 disabled:opacity-55";

export const field =
  "w-full min-h-11 rounded-input border border-transparent bg-surface-100 px-3.5 py-2.5 text-body text-ink-900 placeholder:text-ink-500 transition-colors focus:border-ink-900 focus:bg-white focus:outline-none aria-invalid:border-chilli-700";

export const chip =
  "inline-flex min-h-9 max-md:min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-surface-100 px-3 text-meta font-semibold text-ink-900 transition-colors hover:bg-line-200 aria-pressed:bg-ink-900 aria-pressed:text-white aria-expanded:bg-ink-900 aria-expanded:text-white";

export const card = "rounded-card border border-line-200 bg-white";
// grid-cols-1 is minmax(0, 1fr): without it a long truncated line widens the phone column past the screen.
export const cardGrid = "grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";
export const popoverPanel = "rounded-card border border-line-200 bg-white shadow-pop animate-fade-in";
