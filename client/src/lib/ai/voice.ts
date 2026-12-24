import { tts } from "@/lib/api/client";
import type { TtsIn } from "@/types/api";

export type VoiceMode = "off" | "browser" | "genie";
type Lang = NonNullable<TtsIn["language"]>;
const KEY = "twiggy.voice";

export const loadVoiceMode = (): VoiceMode => {
  const v = typeof window === "undefined" ? null : localStorage.getItem(KEY);
  // Genie (Sarvam Bulbul) is the default; a saved choice wins.
  return v === "off" || v === "browser" ? v : "genie";
};
export const saveVoiceMode = (m: VoiceMode) => localStorage.setItem(KEY, m);

// Unicode script blocks for Bulbul's 11 languages. Devanagari is shared by Hindi and Marathi.
const SCRIPTS: [RegExp, Lang][] = [
  [/[\u0980-\u09FF]/, "bn-IN"],
  [/[\u0A00-\u0A7F]/, "pa-IN"],
  [/[\u0A80-\u0AFF]/, "gu-IN"],
  [/[\u0B00-\u0B7F]/, "od-IN"],
  [/[\u0B80-\u0BFF]/, "ta-IN"],
  [/[\u0C00-\u0C7F]/, "te-IN"],
  [/[\u0C80-\u0CFF]/, "kn-IN"],
  [/[\u0D00-\u0D7F]/, "ml-IN"],
  [/[\u0900-\u097F]/, "hi-IN"],
];
const SUPPORTED = new Set<string>([...SCRIPTS.map(([, l]) => l), "en-IN", "mr-IN"]);

// Language the user last spoke in (from speech-to-text); tells Marathi from Hindi.
let spoken: Lang | null = null;
export function rememberSpokenLanguage(code: string | null | undefined) {
  spoken = code && SUPPORTED.has(code) ? (code as Lang) : null;
}

/** Bulbul language code for a reply, from its script. Roman-script text (English, Hinglish) is en-IN. */
export function replyLanguage(text: string): Lang {
  const lang = SCRIPTS.find(([re]) => re.test(text))?.[1] ?? "en-IN";
  return lang === "hi-IN" && spoken === "mr-IN" ? "mr-IN" : lang;
}

let audio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  if (typeof window === "undefined") return;
  speechSynthesis?.cancel();
  audio?.pause();
  audio = null;
}

function speakBrowser(text: string, lang: Lang) {
  if (!("speechSynthesis" in window)) return;
  const voices = speechSynthesis.getVoices();
  const is = (code: string) => (v: SpeechSynthesisVoice) => v.lang.replace("_", "-") === code;
  // Reply's language first; for English, an Indian English voice, then Hindi, then the default.
  const voice = voices.find(is(lang)) ?? voices.find(is("en-IN")) ?? voices.find(is("hi-IN"));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

/** Reads text aloud. Genie voice falls back to the browser voice when /api/tts fails (e.g. 503). */
export async function speak(text: string, mode: VoiceMode) {
  stopSpeaking();
  const clean = text.replace(/[*_#`>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 2500);
  if (!clean) return;
  const lang = replyLanguage(clean);
  if (mode !== "genie") return speakBrowser(clean, lang);
  try {
    const blob = await tts({ text: clean, language: lang });
    const url = URL.createObjectURL(blob);
    audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  } catch {
    speakBrowser(clean, lang);
  }
}
