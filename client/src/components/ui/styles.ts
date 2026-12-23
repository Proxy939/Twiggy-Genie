// Shared class recipes matching the Twiggy Genie landing page aesthetic. Tokens come from styles/globals.css.

const pill =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-ink-900 px-5 text-body font-bold shadow-btn transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-55 aria-busy:cursor-progress aria-busy:opacity-70";

export const btn = `${pill} bg-brand-500 text-ink-900 hover:bg-[#ff9a2e]`;
export const btnSky = `${pill} bg-sky-500 text-white hover:bg-sky-600`;
export const btnDark = `${pill} bg-ink-900 text-white hover:bg-ink-700`;
export const btnQuiet = `${pill} bg-white text-ink-900 hover:bg-surface-50`;
export const btnText =
  "inline-flex min-h-9 max-md:min-h-11 items-center gap-1.5 rounded-full px-2.5 text-meta font-bold text-ink-900 underline-offset-4 hover:text-sky-700 hover:underline disabled:opacity-55";
export const iconBtn =
  "inline-flex size-10 max-md:size-11 shrink-0 items-center justify-center rounded-full border-2 border-transparent text-ink-900 transition-colors hover:border-ink-900 hover:bg-surface-50 disabled:opacity-55";

export const field =
  "w-full min-h-11 rounded-input border-2 border-ink-900/25 bg-white px-3.5 py-2.5 text-body text-ink-900 placeholder:text-ink-500 transition-all focus:border-ink-900 focus:shadow-btn focus:outline-none aria-invalid:border-chilli-700";

export const chip =
  "inline-flex min-h-9 max-md:min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-3.5 text-meta font-bold text-ink-900 transition-all hover:-translate-y-0.5 hover:bg-surface-50 aria-pressed:bg-ink-900 aria-pressed:text-white aria-expanded:bg-ink-900 aria-expanded:text-white";

export const card = "rounded-card border-2 border-ink-900 bg-white shadow-card";
// grid-cols-1 is minmax(0, 1fr): without it a long truncated line widens the phone column past the screen.
export const cardGrid = "grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";
export const popoverPanel = "rounded-card border-2 border-ink-900 bg-white shadow-pop animate-fade-in";
// Phones only (below sm): a grid becomes one swipeable row; sm and up keep the grid untouched.
export const mobileRail =
  "no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:scroll-px-4 max-sm:px-4 max-sm:pb-2 max-sm:*:w-[78%] max-sm:*:shrink-0 max-sm:*:snap-start";
