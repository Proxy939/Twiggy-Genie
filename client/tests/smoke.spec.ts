import { expect, test } from "@playwright/test";
import { rest, signedIn, signupUser, stubChat } from "./helpers";

// Sign in, send intent #1, see a tool step and the cart, confirm, reach tracking.
// SMOKE_LIVE=1 talks to the real Genie (needs SARVAM_API_KEY or GEMINI_API_KEY on the server).
// Otherwise /api/chat is stubbed with an AI SDK UI message stream whose cart and order are real
// REST calls, so the cart panel, the order card and the tracking page all show server data.
const INTENT_1 = "order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian";
const LIVE = !!process.env.SMOKE_LIVE;

test("intent #1 from chat to tracking", async ({ page }) => {
  const email = `smoke-${Date.now()}@example.com`;
  const password = "smoke-pass-123";
  const { token } = await rest("/api/auth/signup", null, { email, password, city: "Bengaluru", diet: "veg", allergens: ["peanut"] });

  if (!LIVE) await stubChat(page, token);

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/home");
  await page.goto("/genie");

  const composer = page.getByLabel("Message Genie");
  await composer.fill(INTENT_1);
  await composer.press("Enter");

  await expect(page.getByTestId("tool-step").filter({ hasText: /^Added \d+ × / }).first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("cart").getByText("Total")).toBeVisible();
  await expect(page.getByTestId("cart").locator("li").first()).toContainText("×");

  await page.getByRole("button", { name: "Place order" }).click();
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

test("listing filters live in the URL", async ({ page }) => {
  const { token } = await signupUser();
  await signedIn(page, token);
  await page.goto("/restaurants");
  await page.getByRole("group", { name: "Cuisine" }).getByRole("button", { name: "Chinese" }).click();
  await expect(page).toHaveURL(/cuisine=Chinese/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chinese restaurants");
  await expect(page.getByRole("main").locator("li").first()).toContainText("Chinese");

  await page.getByRole("button", { name: "Rating" }).click();
  await page.getByRole("dialog", { name: "Rating" }).getByText("4.0+ ★").click();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/min_rating=4\.0/);

  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(/\/restaurants$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Restaurants in Bengaluru");
});

test("menu: dish dialog by keyboard, then the replace-cart choice", async ({ page }) => {
  const { token } = await signupUser();
  const [a, b] = (await rest("/api/restaurants?limit=2", token)).results;
  const allowed = async (id: string) =>
    (await rest(`/api/restaurants/${id}/menu`, token)).dishes.find((d: { allowed_for_you: boolean }) => d.allowed_for_you);
  const [dishA, dishB] = [await allowed(a.id), await allowed(b.id)];
  await signedIn(page, token);
  const cart = page.getByTestId("cart");

  await page.goto(`/restaurants/${a.id}`);
  const title = page.getByRole("main").getByRole("button", { name: dishA.name, exact: true }).first();
  await title.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: dishA.name });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(title).toBeFocused();

  await title.click();
  await dialog.getByRole("button", { name: `Add one ${dishA.name}` }).click();
  await dialog.getByRole("button", { name: `Add to cart · ₹${(dishA.price * 2).toLocaleString("en-IN")}` }).click();
  await expect(dialog).toBeHidden();
  await expect(cart.getByRole("link", { name: a.name, exact: true })).toBeVisible();
  await expect(cart.locator("li").first()).toContainText("2 ×");

  await page.goto(`/restaurants/${b.id}`);
  const replace = page.getByRole("dialog", { name: "Replace your cart?" });
  await page.getByRole("button", { name: `Add ${dishB.name}`, exact: true }).first().click();
  await replace.getByRole("button", { name: "Keep cart" }).click();
  await expect(replace).toBeHidden();
  await expect(cart.getByRole("link", { name: a.name, exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Add ${dishB.name}`, exact: true }).first().click();
  await replace.getByRole("button", { name: "Replace cart" }).click();
  await expect(replace).toBeHidden();
  await expect(cart.getByRole("link", { name: b.name, exact: true })).toBeVisible();
});

test("checkout: small order, stale summary, then the high-value second confirm", async ({ page }) => {
  const { token } = await signupUser();
  const r = (await rest("/api/restaurants?limit=1", token)).results[0];
  type D = { id: string; name: string; price: number; allowed_for_you: boolean };
  const dishes: D[] = (await rest(`/api/restaurants/${r.id}/menu`, token)).dishes.filter((d: D) => d.allowed_for_you);
  const dish = dishes.reduce((a, b) => (b.price > a.price ? b : a));
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  await signedIn(page, token);
  const place = page.getByRole("button", { name: /^Place order/ });

  // Small order; a failed preview and a failed place each offer "Try again" (one dropped request each).
  const failOnce = async (url: string) => {
    let fail = true;
    await page.route(url, (route) =>
      fail && route.request().method() === "POST" ? ((fail = false), route.abort()) : route.fallback(),
    );
  };
  const tryAgain = page.getByRole("button", { name: "Try again" });
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
  await failOnce("**/api/orders/preview");
  await page.goto("/checkout");
  await expect(page.getByText("Demo: no payment is taken.")).toBeVisible();
  await tryAgain.click();
  await expect(place).toHaveText(`Place order · ${inr(dish.price)}`);
  await page.getByRole("button", { name: `Add one ${dish.name}` }).click();
  await expect(place).toHaveText(`Place order · ${inr(dish.price * 2)}`);
  await expect(place).toBeEnabled();
  await failOnce("**/api/orders");
  await place.click();
  await tryAgain.click();
  await page.waitForURL(/\/orders\//);
  await expect(page.getByTestId("tracking-status")).toBeVisible();
  await expect(page.getByText("Order placed")).toBeVisible();

  // The cart changes elsewhere after the summary was made.
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1 });
  await page.goto("/checkout");
  await expect(place).toBeEnabled();
  await rest(`/api/cart/items/${dish.id}`, token, { quantity: 2 }, "PATCH");
  await place.click();
  await expect(page.getByText("Your cart changed after this summary was made.")).toBeVisible();
  await page.getByRole("button", { name: "Review order again" }).click();
  await expect(place).toHaveText(`Place order · ${inr(dish.price * 2)}`);

  // Above ₹2,000 the first place is refused until the second, explicit confirm.
  await rest(`/api/cart/items/${dish.id}`, token, { quantity: Math.ceil(2001 / dish.price) }, "PATCH");
  await page.reload();
  await expect(place).toBeEnabled();
  await place.click();
  const confirm = page.getByRole("dialog", { name: "Confirm a large order" });
  await confirm.getByRole("button", { name: /^Place ₹/ }).click();
  await page.waitForURL(/\/orders\//);
  await expect(page.getByTestId("tracking-status")).toBeVisible();

  // Above the profile budget (under ₹2,000): warns and requires one explicit second confirm.
  const budget = Math.max(100, dish.price - 50);
  await rest("/api/me/profile", token, { default_budget_inr: budget }, "PUT");
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
  await page.goto("/checkout");
  await expect(page.getByText(`Above your ${inr(budget)} budget`)).toBeVisible();
  await expect(place).toBeEnabled();
  await place.click();
  const overBudget = page.getByRole("dialog", { name: "Confirm over-budget order" });
  await expect(overBudget).toContainText(`Above your ${inr(budget)} budget`);
  await overBudget.getByRole("button", { name: /^Place ₹/ }).click();
  await page.waitForURL(/\/orders\//);
  await expect(page.getByTestId("tracking-status")).toBeVisible();
});

test("tracking: route diagram, Ask Genie, and cancel behind a confirm", async ({ page }) => {
  const { token } = await signupUser();
  const r = (await rest("/api/restaurants?limit=1", token)).results[0];
  const dish = (await rest(`/api/restaurants/${r.id}/menu`, token)).dishes.find((d: { allowed_for_you: boolean }) => d.allowed_for_you);
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
  const preview = await rest("/api/orders/preview", token, {});
  const order = await rest("/api/orders", token, { confirmation_id: preview.confirmation_id });
  await signedIn(page, token);
  await page.goto(`/orders/${order.id}`);
  await expect(page.getByTestId("tracking-status")).toBeVisible();
  await expect(page.getByRole("img", { name: new RegExp(`^Route from ${r.name}`) })).toBeVisible();

  await page.getByRole("button", { name: "Ask Genie about this order" }).click();
  const panel = page.getByRole("dialog", { name: "Genie" });
  await expect(panel.getByLabel("Message Genie")).toHaveValue(`Where is my order from ${r.name}?`);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  const cancel = page.getByRole("button", { name: "Cancel order" });
  await cancel.click();
  const confirm = page.getByRole("dialog", { name: "Cancel this order?" });
  await confirm.getByRole("button", { name: "Keep order" }).click();
  await expect(confirm).toBeHidden();
  await expect(cancel).toBeFocused();
  await cancel.click();
  await confirm.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByTestId("tracking-status")).toHaveText("Cancelled");
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);
});

// Real /api/chat, no keys on the server: the panel explains and offers the menu path, and the
// conversation carries over to /genie because both share one Chat.
test("Genie panel without AI keys, then the full page", async ({ page }) => {
  test.skip(LIVE, "needs a server without AI keys");
  const { token } = await signupUser();
  await signedIn(page, token);
  await page.goto("/restaurants");
  await page.getByRole("banner").getByRole("button", { name: "Ask Genie" }).click();
  const panel = page.getByRole("dialog", { name: "Genie" });
  await expect(panel.getByLabel("Message Genie")).toBeFocused(); // not "Open full page", which showModal picks by default
  await panel.getByLabel("Message Genie").fill("Biryani under 300");
  await panel.getByLabel("Message Genie").press("Enter");
  await expect(panel.getByRole("link", { name: "Browse restaurants" })).toBeVisible();
  await expect(panel).toContainText("Genie isn't set up on this server yet.");

  await panel.getByRole("link", { name: "Open full page" }).click();
  await expect(page).toHaveURL(/\/genie$/);
  await expect(page.getByRole("log", { name: "Conversation" })).toContainText("Biryani under 300");
  await expect(page.getByLabel("Message Genie")).toHaveCount(1);
});
