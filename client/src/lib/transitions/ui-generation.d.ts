export interface GenerateOptions {
  variant?: "ui" | "generation" | "text" | "small-text" | "image" | "auto" | "transform" | "scan" | "analyze";
  mode?: "skeleton" | "skeleton-texts";
  duration?: number;
  delay?: number;
  reveal?: "scan" | "fade";
  fadeDuration?: number;
  revealAt?: number;
  maxParts?: number;
  keys?: number;
  onDone?: ((el: Element) => void) | null;
}

export interface GenerateRun {
  finished: Promise<void>;
  cancel: () => void;
  element: Element;
}

export function generate(element: Element, options?: GenerateOptions): GenerateRun;
export function auto(): void;
