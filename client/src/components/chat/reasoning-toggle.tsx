"use client";
import { useState } from "react";
import { loadReasoning, saveReasoning } from "@/lib/ai/reasoning";

const OPTIONS: [boolean, string, string][] = [
  [false, "Off", "Faster replies. Good for simple orders."],
  [true, "On", "Genie thinks first. Better for edits like swaps or vague requests."],
];

/** Reasoning on/off for Genie's next messages, saved in localStorage. */
export function ReasoningToggle() {
  const [on, setOn] = useState(loadReasoning);
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">Genie reasoning</legend>
      <span aria-hidden className="text-meta font-medium text-ink-600">
        Reasoning
      </span>
      <div className="flex rounded-full bg-surface-100 p-0.5 text-meta">
        {OPTIONS.map(([value, label, hint]) => (
          <label
            key={label}
            title={hint}
            className="cursor-pointer rounded-full px-2.5 py-1 font-semibold text-ink-600 transition-colors has-checked:bg-white has-checked:text-ink-900 has-checked:shadow-xs has-focus-visible:outline-2 has-focus-visible:outline-ink-900"
          >
            <input
              type="radio"
              name="reasoning"
              checked={on === value}
              onChange={() => {
                setOn(value);
                saveReasoning(value);
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
