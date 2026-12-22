import type { Page, Route } from "@playwright/test";

// Shared by the Playwright specs: REST calls to the real API and a stub for the AI SDK chat stream.
export const API = "http://localhost:8000";
export const ORIGIN = "http://localhost:3000";

export async function rest(path: string, token: string | null, body?: unknown, method = body === undefined ? "GET" : "POST") {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

export const cors = { "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "*", "access-control-allow-methods": "POST" };

export function fulfillStream(route: Route, parts: object[]) {
  const id = `msg-${Math.random().toString(36).slice(2)}`;
  const chunks = [{ type: "start", messageId: id }, ...parts, { type: "finish" }];
  return route.fulfill({
    status: 200,
    headers: { ...cors, "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
    body: chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n",
  });
}

export const tool = (id: string, toolName: string, input: object, output: unknown) => [
  { type: "start-step" },
  { type: "tool-input-available", toolCallId: id, toolName, input },
  { type: "tool-output-available", toolCallId: id, output },
  { type: "finish-step" },
];
export const text = (id: string, t: string) => [
  { type: "start-step" },
  { type: "text-start", id },
  { type: "text-delta", id, delta: t },
  { type: "text-end", id },
  { type: "finish-step" },
];

/**
 * Stubs /api/chat with an AI SDK UI message stream whose cart, preview and order are real REST calls:
 * any message searches, adds the first match and previews; "yes" places the order.
 */
export async function stubChat(page: Page, token: string) {
  let confirmationId = "";
  await page.route(`${API}/api/chat`, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON();
    const said = body.messages.at(-1).parts.find((p: { type: string }) => p.type === "text").text;
    if (said === "yes") {
      const order = await rest("/api/orders", token, { confirmation_id: confirmationId });
      return fulfillStream(route, [
        ...tool("c4", "place_order", { confirmation_id: confirmationId }, order),
        { type: "data-order", data: order },
        ...text("t2", `Order placed with ${order.restaurant.name}. I'll keep you posted here.`),
      ]);
    }
    const query = { query: "spicy", max_price: 300, max_eta_minutes: 30, min_spice: 3 };
    const found = await rest("/api/restaurants?max_price=300&min_spice=3", token);
    const dish = found.results[0].matching_dishes[0];
    const cart = await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
    const preview = await rest("/api/orders/preview", token, {});
    confirmationId = preview.confirmation_id;
    return fulfillStream(route, [
      ...tool("c1", "search_restaurants", query, found),
      ...tool("c2", "add_to_cart", { dish_id: dish.id, quantity: 1 }, cart),
      { type: "data-cart", data: cart },
      ...tool("c3", "preview_order", {}, preview),
      ...text("t1", `I added ${dish.name}. Total ₹${preview.total_inr}, about ${preview.eta_minutes} min. Shall I place it?`),
    ]);
  });
}

/** Creates a fresh account through REST. Returns its token and email. */
export async function signupUser(overrides: Record<string, unknown> = {}) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  const { token } = await rest("/api/auth/signup", null, { email, password: "e2e-pass-1234", city: "Bengaluru", diet: "veg", allergens: [], ...overrides });
  return { token: token as string, email };
}

/** Signs the page in before any script runs (the client reads localStorage["twiggy.token"]). */
export const signedIn = (page: Page, token: string) =>
  page.addInitScript((t) => localStorage.setItem("twiggy.token", t), token);
