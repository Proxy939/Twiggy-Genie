"use client";
import type { Cart } from "@/types/api";

// Tool inputs and outputs are untyped JSON from the stream.
type Step = { name: string; state: string; input?: any; output?: any; errorText?: string };

function label({ name, state, input, output }: Step, city: string): string {
  const done = state === "output-available";
  const err = output?.error;
  if (err) return `Stopped: ${err.message}`;
  switch (name) {
    case "search_restaurants":
      if (!done) return `Searching ${city}${input?.query ? ` for “${input.query}”` : ""}…`;
      return `Found ${output?.results?.length ?? 0} restaurant${output?.results?.length === 1 ? "" : "s"} in ${city}`;
    case "get_menu":
      return done ? `Read the menu of ${output?.restaurant?.name}` : "Reading a menu…";
    case "add_to_cart": {
      if (!done) return "Adding to the cart…";
      const item = (output as Cart).items?.find((i) => i.dish_id === input?.dish_id);
      return item ? `Added ${input?.quantity ?? 1} × ${item.name}` : "Updated the cart";
    }
    case "remove_from_cart":
      return done ? "Removed a dish from the cart" : "Removing a dish…";
    case "view_cart":
      return done ? "Checked the cart" : "Checking the cart…";
    case "preview_order":
      return done ? `Prepared the order summary, ${output?.eta_minutes} min` : "Preparing the order summary…";
    case "place_order":
      return done ? "Placed the order" : "Placing the order…";
    case "track_order":
      return done ? "Checked the order status" : "Checking the order…";
    case "cancel_order":
      return done ? "Cancelled the order" : "Cancelling the order…";
    default:
      return name.replaceAll("_", " ");
  }
}

/** One readable line per tool call, with the raw call one click away. */
export function ToolStep({ step, city }: { step: Step; city: string }) {
  const failed = step.state === "output-error" || step.output?.error;
  return (
    <details className="group text-sm" data-testid="tool-step">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-neutral-600 hover:text-neutral-900">
        <span aria-hidden className={`size-1.5 rounded-full ${failed ? "bg-chilli-700" : step.state === "output-available" ? "bg-leaf-700" : "animate-pulse bg-neutral-400"}`} />
        <span className={failed ? "text-chilli-700" : ""}>{step.errorText ? `Failed: ${step.errorText}` : label(step, city)}</span>
      </summary>
      <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-neutral-100 p-2 text-xs whitespace-pre-wrap">
        {step.name}({JSON.stringify(step.input ?? {}, null, 1)})
      </pre>
    </details>
  );
}
