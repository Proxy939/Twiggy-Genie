"use client";
import type { VoiceMode } from "@/lib/ai/voice";

const OPTIONS: [VoiceMode, string, string][] = [
  ["off", "Off", "Silent. Use Read aloud on a reply to hear it."],
  ["browser", "Browser", "Your browser's built-in voice. Free and instant."],
  ["genie", "Genie", "Indian English and Hinglish voice from Sarvam Bulbul."],
];

/** 3-state voice output segmented pill selector. */
export function VoiceToggle({ mode, onChange }: { mode: VoiceMode; onChange: (m: VoiceMode) => void }) {
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">Read replies aloud</legend>
      <span aria-hidden className="hidden text-meta font-medium text-ink-600 sm:inline">
        Voice
      </span>
      <div className="flex rounded-full bg-surface-100 p-0.5 text-meta">
        {OPTIONS.map(([value, label, hint]) => (
          <label
            key={value}
            title={hint}
            className="cursor-pointer rounded-full px-2.5 py-1 font-semibold text-ink-600 transition-colors has-checked:bg-white has-checked:text-ink-900 has-checked:shadow-xs has-focus-visible:outline-2 has-focus-visible:outline-ink-900"
          >
            <input
              type="radio"
              name="voice"
              value={value}
              checked={mode === value}
              onChange={() => onChange(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
