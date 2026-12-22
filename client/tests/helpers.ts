import type { Page, Route } from "@playwright/test";

// Shared by the Playwright specs: REST calls to the real API and a stub for the AI SDK chat stream.
export const API = `http://localhost:${process.env.PW_API_PORT ?? "8000"}`;
export const ORIGIN = `http://localhost:${process.env.PW_WEB_PORT ?? "3000"}`;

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
 * any message searches, adds the first match and previews; "yes", "place the order" or "order it" places it.
 */
export async function stubChat(page: Page, token: string) {
  let confirmationId = "";
  await page.route(`${API}/api/chat`, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON();
    const said = body.messages.at(-1).parts.find((p: { type: string }) => p.type === "text").text;
    if (/^(yes|place the order|order it)\b/i.test(said)) {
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

/** Places one order for the first allowed dish of the first restaurant, through REST. */
export async function placeOrder(token: string) {
  const r = (await rest("/api/restaurants?limit=1", token)).results[0];
  const dish = (await rest(`/api/restaurants/${r.id}/menu`, token)).dishes.find((d: { allowed_for_you: boolean }) => d.allowed_for_you);
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
  const preview = await rest("/api/orders/preview", token, {});
  return rest("/api/orders", token, { confirmation_id: preview.confirmation_id });
}

type Step = { status: string; reached: boolean; at: string };
/**
 * A copy of a real order moved to `status`: OUT_FOR_DELIVERY left 60 s ago and is due in 60 s,
 * or DELIVERED 10 s ago. Earlier steps are reached a minute apart.
 */
export function craftOrder<T extends { status: string; timeline: Step[] }>(order: T, status: "OUT_FOR_DELIVERY" | "DELIVERED"): T {
  const now = Date.now();
  const t = order.timeline.findIndex((s) => s.status === status);
  const at = (ms: number) => new Date(now + ms).toISOString();
  const timeline = order.timeline.map((s, i) => ({
    ...s,
    reached: i <= t,
    at: i < t ? at(-(t - i + 1) * 60_000) : i === t ? at(status === "DELIVERED" ? -10_000 : -60_000) : at((i - t) * 60_000),
  }));
  return { ...order, status, timeline, cancellable: false, eta_remaining_minutes: status === "DELIVERED" ? 0 : 1 };
}

/** Serves `order` for GET /api/orders/<id> and its SSE stream, instead of the real server. */
export async function stubOrder(page: Page, order: { id: string }) {
  await page.unroute(`${API}/api/orders/${order.id}**`);
  await page.route(`${API}/api/orders/${order.id}**`, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({
        status: 204,
        headers: { ...cors, "access-control-allow-methods": "GET", "access-control-allow-headers": "authorization, content-type, accept" },
      });
    const events = route.request().url().endsWith("/events");
    return route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": events ? "text/event-stream" : "application/json" },
      body: events ? `event: order\ndata: ${JSON.stringify(order)}\n\n` : JSON.stringify(order),
    });
  });
}

/** The owner adds D0001 and shares the cart; the friend joins. Returns the group cart id. */
export async function shareAndJoin(owner: string, friend: string) {
  await rest("/api/cart/items", owner, { dish_id: "D0001", quantity: 1 });
  const share = await rest("/api/cart/share", owner, {});
  await rest("/api/group/join", friend, { token: share.token });
  return share.cart_id as string;
}
/** shareAndJoin, the friend adds another dish from R001, the owner places the order. */
export async function groupOrder(owner: string, friend: string) {
  const cartId = await shareAndJoin(owner, friend);
  const menu = await rest("/api/restaurants/R001/menu", friend);
  const dish = menu.dishes.find((d: { id: string; allowed_for_you: boolean }) => d.allowed_for_you && d.id !== "D0001");
  await rest(`/api/group/${cartId}/items`, friend, { dish_id: dish.id, quantity: 1 });
  const preview = await rest("/api/orders/preview", owner, {});
  const order = await rest("/api/orders", owner, { confirmation_id: preview.confirmation_id });
  return { cartId, order };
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
