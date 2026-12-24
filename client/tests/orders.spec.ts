import { expect, test } from "@playwright/test";
import { API, craftOrder, fulfillStream, placeOrder, rest, signedIn, signupUser, stubChat, stubOrder, text, tool } from "./helpers";

// Recommendation cards, the in-chat checkout card, the /orders list and the demo tracking map.
// /api/chat is stubbed; carts, profiles and orders are real REST calls.

test("chat recommendation cards add to the cart", async ({ page }) => {
  const { token } = await signupUser({ diet: "nonveg", city: "Hyderabad" }); // Hyderabad has chicken biryani
  const found = await rest(`/api/restaurants?q=${encodeURIComponent("chicken biryani")}&recommend=true`, token);
  expect(found.top_pick, "search returns a shortlist").toBeTruthy();
  const top = found.top_pick;
  await page.route(`${API}/api/chat`, (route) =>
    fulfillStream(route, [...tool("c1", "search_restaurants", { query: "chicken biryani" }, found), ...text("t1", "Here are a few picks.")]),
  );
  await signedIn(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("best chicken biryani near me");
  await page.getByLabel("Message Genie").press("Enter");

  const recs = page.getByRole("region", { name: "Recommended dishes" });
  await expect(recs).toContainText("Top pick");
  await expect(recs).toContainText(top.name);
  await expect(recs).toContainText(top.reason);
  await recs.getByRole("button", { name: `Add ${top.name} from ${top.restaurant_name}` }).click();
  await expect(page.getByTestId("cart")).toContainText(top.name);
});

test("partial matches are labelled closest matches", async ({ page }) => {
  // Bengaluru has chicken dishes but no chicken biryani.
  const { token } = await signupUser({ diet: "nonveg" });
  const found = await rest(`/api/restaurants?q=${encodeURIComponent("chicken biryani")}&recommend=true`, token);
  expect(found.results).toEqual([]);
  await page.route(`${API}/api/chat`, (route) =>
    fulfillStream(route, [...tool("c1", "search_restaurants", { query: "chicken biryani" }, found), ...text("t1", "No biryani here; closest options.")]),
  );
  await signedIn(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("best chicken biryani near me");
  await page.getByLabel("Message Genie").press("Enter");
  await expect(page.getByRole("region", { name: "Closest matches" })).toContainText("Closest match");
});

test("a saved phone can be cleared", async ({ page }) => {
  const { token } = await signupUser({ phone: "98765 43210", address_text: "14 Residency Road" });
  const phone = async () => (await rest("/api/me", token)).profile.phone;
  await signedIn(page, token);
  await page.goto("/profile");
  await page.getByLabel("Phone (optional)").fill("");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect.poll(phone).toBeNull();

  await rest("/api/me/profile", token, { phone: "9876543210" }, "PUT");
  await stubChat(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("something spicy under 300");
  await page.getByLabel("Message Genie").press("Enter");
  const card = page.getByRole("region", { name: "Checkout" });
  await card.getByRole("button", { name: "Edit phone" }).click();
  await card.getByLabel("Phone (optional)").fill("");
  await card.getByRole("button", { name: "Save" }).click();
  await expect.poll(phone).toBeNull();
});

test("in-chat checkout card places the order", async ({ page }) => {
  const { token } = await signupUser({ address_text: "14 Residency Road" });
  await stubChat(page, token);
  await signedIn(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("something spicy under 300");
  await page.getByLabel("Message Genie").press("Enter");

  const dialog = page.getByRole("region", { name: "Checkout" });
  await expect(dialog).toContainText("14 Residency Road");
  await expect(dialog).toContainText("Pay on delivery");
  await expect(dialog).toContainText("Demo");
  await expect(dialog).toContainText("Total");
  await expect(page.getByLabel("Message Genie")).toBeFocused(); // the card never steals focus

  await dialog.getByLabel("Phone (optional)").fill("12345");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  // Place order waits for a pending profile save.
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route(`${API}/api/me/profile`, async (r) => {
    if (r.request().method() === "PUT") await held;
    await r.continue();
  });
  await dialog.getByLabel("Phone (optional)").fill("98765 43210");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("button", { name: "Place order" })).toBeDisabled();
  release();
  await expect(dialog).toContainText("+919876543210");
  await expect(dialog.getByRole("button", { name: "Place order" })).toBeEnabled();

  await dialog.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByTestId("order-status")).toBeVisible({ timeout: 60_000 });
  const [order] = await rest("/api/orders", token);
  expect(order.delivery_address.phone).toBe("+919876543210");
});

test("in-chat checkout card warns above budget and asks a second confirm", async ({ page }) => {
  const { token } = await signupUser({ default_budget_inr: 100, address_text: "14 Residency Road" });
  await rest("/api/cart/items", token, { dish_id: "D0001", quantity: 1, replace_cart: true });
  const preview = await rest("/api/orders/preview", token, {});
  expect(preview.over_budget).toBe(true);
  let confirmed = false;
  await page.route(`${API}/api/chat`, async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST" } });
    const said = route.request().postDataJSON().messages.at(-1).parts.find((p: { type: string }) => p.type === "text").text;
    if (/^place the order/i.test(said)) {
      confirmed = true;
      return fulfillStream(route, text("t2", "Confirmed."));
    }
    return fulfillStream(route, [...tool("c3", "preview_order", {}, preview), ...text("t1", "Ready to place?")]);
  });
  await signedIn(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("preview my order");
  await page.getByLabel("Message Genie").press("Enter");

  const card = page.getByRole("region", { name: "Checkout" });
  await expect(card).toContainText("Above your ₹100 budget");
  await card.getByRole("button", { name: "Place order" }).click();
  const second = page.getByRole("dialog", { name: "Confirm over-budget order" });
  await expect(second).toContainText("Above your ₹100 budget");
  await second.getByRole("button", { name: /^Place ₹/ }).click();
  await expect.poll(() => confirmed).toBe(true);
});

test("/orders opens the order view", async ({ page }) => {
  const { token } = await signupUser({ phone: "98765 43210", address_text: "14 Residency Road" });
  const order = await placeOrder(token);
  await signedIn(page, token);
  await page.goto("/orders");
  await expect(page.getByRole("heading", { level: 1, name: "Your orders" })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(order.restaurant.name) }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${order.id}$`));
  await expect(page.getByTestId("tracking-status")).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
  await expect(page.getByText("+919876543210")).toBeVisible();
  await expect(page.locator("figure[data-route]")).toBeVisible();
});

test("tracking follows status to delivered", async ({ page }) => {
  const { token } = await signupUser();
  const order = await placeOrder(token);
  await signedIn(page, token);
  const figure = page.locator("figure[data-route]");

  await stubOrder(page, craftOrder(order, "OUT_FOR_DELIVERY"));
  await page.goto(`/orders/${order.id}`);
  await expect(page.getByTestId("tracking-status")).toHaveText("Out for delivery");
  await expect(page.getByTestId("car-marker")).toBeAttached();
  await expect
    .poll(async () => Number(await figure.getAttribute("data-progress")), { timeout: 15_000 })
    .toBeGreaterThan(0.3);
  expect(Number(await figure.getAttribute("data-progress"))).toBeLessThan(0.7);
  await expect(figure).toHaveAttribute("data-animating", "true");
  await expect(page.getByTestId("delivered-confirmation")).toHaveCount(0);

  await stubOrder(page, craftOrder(order, "DELIVERED"));
  await page.reload();
  await expect(page.getByTestId("tracking-status")).toHaveText("Delivered");
  await expect(figure).toHaveAttribute("data-progress", "1.00");
  await expect(figure).toHaveAttribute("data-animating", "false"); // delivered: the animation stops
  await expect(page.getByTestId("delivered-confirmation")).toBeVisible();
});
