import { expect, test, type Route } from "@playwright/test";

// Sign in, send intent #1, see a tool step and the cart, confirm, reach tracking.
// SMOKE_LIVE=1 talks to the real Genie (needs SARVAM_API_KEY or GEMINI_API_KEY on the server).
// Otherwise /api/chat is stubbed with an AI SDK UI message stream whose cart and order are real
// REST calls, so the cart panel, the order card and the tracking page all show server data.
const API = "http://localhost:8000";
const ORIGIN = "http://localhost:3000";
const INTENT_1 = "order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian";
const LIVE = !!process.env.SMOKE_LIVE;

async function rest(path: string, token: string | null, body?: unknown, method = body === undefined ? "GET" : "POST") {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const cors = { "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "*", "access-control-allow-methods": "POST" };

function fulfillStream(route: Route, parts: object[]) {
  const id = `msg-${Math.random().toString(36).slice(2)}`;
  const chunks = [{ type: "start", messageId: id }, ...parts, { type: "finish" }];
  return route.fulfill({
    status: 200,
    headers: { ...cors, "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
    body: chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n",
  });
}

const tool = (id: string, toolName: string, input: object, output: unknown) => [
  { type: "start-step" },
  { type: "tool-input-available", toolCallId: id, toolName, input },
  { type: "tool-output-available", toolCallId: id, output },
  { type: "finish-step" },
];
const text = (id: string, t: string) => [
  { type: "start-step" },
  { type: "text-start", id },
  { type: "text-delta", id, delta: t },
  { type: "text-end", id },
  { type: "finish-step" },
];

test("intent #1 from chat to tracking", async ({ page }) => {
  const email = `smoke-${Date.now()}@example.com`;
  const password = "smoke-pass-123";
  const { token } = await rest("/api/auth/signup", null, { email, password, city: "Bengaluru", diet: "veg", allergens: ["peanut"] });

  if (!LIVE) {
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

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  const composer = page.getByLabel("Message Genie");
  await composer.fill(INTENT_1);
  await composer.press("Enter");

  await expect(page.getByTestId("tool-step").filter({ hasText: /^Added \d+ × / }).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("cart").getByText("Total")).toBeVisible();
  await expect(page.getByTestId("cart").locator("li").first()).toContainText("×");

  await page.getByRole("button", { name: "Confirm order" }).click();
  await expect(page.getByTestId("order-status")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("cart")).toContainText("Empty");

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    await page.screenshot({ path: `test-results/chat-${width}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("link", { name: "Track order" }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  await expect(page.getByTestId("tracking-status")).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    await page.screenshot({ path: `test-results/tracking-${width}.png`, fullPage: true });
  }
  // Stills of the other signed-in screens, for the layout review at both widths.
  for (const path of ["/restaurants", "/profile"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width > 600 ? 900 : 844 });
      await page.screenshot({ path: `test-results${path}-${width}.png`, fullPage: true });
    }
  }
});
