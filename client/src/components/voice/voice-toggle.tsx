"use client";
import type { VoiceMode } from "@/lib/ai/voice";

const OPTIONS: [VoiceMode, string, string][] = [
  ["off", "Off", "Silent. Use the speaker button on a reply to hear it."],
  ["browser", "Browser", "Your browser's built-in voice. Free and instant."],
  ["genie", "Genie voice", "Indian English and Hinglish voice from Sarvam Bulbul."],
];

/** The 3-state voice output selector from plan §0. */
export function VoiceToggle({ mode, onChange }: { mode: VoiceMode; onChange: (m: VoiceMode) => void }) {
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">Read replies aloud</legend>
      <span aria-hidden className="text-neutral-600">
        Voice
      </span>
      <div className="flex rounded-lg border border-neutral-300 p-0.5">
        {OPTIONS.map(([value, label, hint]) => (
          <label
            key={value}
            title={hint}
            className="cursor-pointer rounded-md px-2.5 py-1 font-medium text-neutral-600 has-checked:bg-neutral-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-leaf-700"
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
