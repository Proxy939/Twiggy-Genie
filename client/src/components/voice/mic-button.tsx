"use client";
import { useRef, useState } from "react";
import { ApiError, transcribe } from "@/lib/api/client";

const MAX_MS = 25_000; // the server takes clips under 30 s

/** Voice input: record, send to /api/voice/transcribe, hand the text to `onText`. */
export function MicButton({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null);

  async function start() {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access was blocked. Allow it in the browser to talk to Genie.");
      return;
    }
    const chunks: Blob[] = [];
    const r = new MediaRecorder(stream);
    rec.current = r;
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setState("working");
      try {
        const { transcript } = await transcribe(new Blob(chunks, { type: r.mimeType }));
        if (transcript.trim()) onText(transcript.trim());
        else setError("Genie didn't catch any words. Try again a little closer to the mic.");
      } catch (e) {
        setError(
          e instanceof ApiError && e.code === "E_AI_NOT_CONFIGURED"
            ? "Voice input isn't set up on this server yet. Type your message instead."
            : e instanceof ApiError && e.code === "E_VOICE_LIMIT"
              ? "Voice input has reached today's limit. Type your message instead."
              : "Couldn't turn the recording into text. Try again or type your message.",
        );
      }
      setState("idle");
    };
    r.start();
    setState("recording");
    setTimeout(() => r.state === "recording" && r.stop(), MAX_MS);
  }

  const recording = state === "recording";
  return (
    <>
      <button
        type="button"
        onClick={() => (recording ? rec.current?.stop() : start())}
        disabled={disabled || state === "working"}
        aria-pressed={recording}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-neutral-300 px-3 text-[15px] font-medium hover:bg-neutral-50 disabled:opacity-60 aria-pressed:border-chilli-700 aria-pressed:bg-chilli-50 aria-pressed:text-chilli-700"
      >
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        <span className="sr-only sm:not-sr-only">{recording ? "Stop" : state === "working" ? "Listening…" : "Speak"}</span>
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm text-chilli-700">
          {error}
        </p>
      )}
    </>
  );
}
