import { tts } from "@/lib/api/client";

export type VoiceMode = "off" | "browser" | "genie";
const KEY = "twiggy.voice";

export const loadVoiceMode = (): VoiceMode => {
  const v = typeof window === "undefined" ? null : localStorage.getItem(KEY);
  // Genie (Sarvam Bulbul) is the default; a saved choice wins.
  return v === "off" || v === "browser" ? v : "genie";
};
export const saveVoiceMode = (m: VoiceMode) => localStorage.setItem(KEY, m);

let audio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  if (typeof window === "undefined") return;
  speechSynthesis?.cancel();
  audio?.pause();
  audio = null;
}

function speakBrowser(text: string) {
  if (!("speechSynthesis" in window)) return;
  const voices = speechSynthesis.getVoices();
  // Plan §0: first hi-IN voice, then en-IN, then the browser default.
  const voice =
    voices.find((v) => v.lang.replace("_", "-") === "hi-IN") ?? voices.find((v) => v.lang.replace("_", "-") === "en-IN");
  const u = new SpeechSynthesisUtterance(text);
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  }
  speechSynthesis.speak(u);
}

/** Reads text aloud. Genie voice falls back to the browser voice when /api/tts fails (e.g. 503). */
export async function speak(text: string, mode: VoiceMode) {
  stopSpeaking();
  const clean = text.replace(/[*_#`>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 2500);
  if (!clean) return;
  if (mode !== "genie") return speakBrowser(clean);
  try {
    const blob = await tts({ text: clean, language: /[\u0900-\u097F]/.test(clean) ? "hi-IN" : "en-IN" });
    const url = URL.createObjectURL(blob);
    audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch {
    speakBrowser(clean);
  }
}
