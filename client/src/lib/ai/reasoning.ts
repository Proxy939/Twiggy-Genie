const KEY = "twiggy.reasoning";

/** Whether Genie (Sarvam) thinks before replying. On by default; a saved choice wins. */
export const loadReasoning = (): boolean =>
  typeof window === "undefined" || localStorage.getItem(KEY) !== "off";
export const saveReasoning = (on: boolean) => localStorage.setItem(KEY, on ? "on" : "off");
