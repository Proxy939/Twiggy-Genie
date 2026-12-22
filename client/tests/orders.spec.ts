import { expect, test } from "@playwright/test";
import { API, craftOrder, fulfillStream, placeOrder, rest, signedIn, signupUser, stubChat, stubOrder, text, tool } from "./helpers";

// Recommendation cards, the in-chat checkout dialog, the /orders list and the demo tracking map.
// /api/chat is stubbed; carts, profiles and orders are real REST calls.

test("chat recommendation cards add to the cart", async ({ page }) => {
  const { token } = await signupUser({ diet: "nonveg" });
  const found = await rest(`/api/restaurants?q=${encodeURIComponent("chicken biryani")}`, token);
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

test("in-chat checkout dialog places the order", async ({ page }) => {
  const { token } = await signupUser({ address_text: "14 Residency Road" });
  await stubChat(page, token);
  await signedIn(page, token);
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("something spicy under 300");
  await page.getByLabel("Message Genie").press("Enter");

  const dialog = page.getByRole("dialog", { name: "Checkout" });
  await expect(dialog).toContainText("14 Residency Road");
  await expect(dialog).toContainText("Pay on delivery");
  await expect(dialog).toContainText("Demo");
  await expect(dialog).toContainText("Total");

  await dialog.getByLabel("Phone (optional)").fill("12345");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Phone (optional)").fill("98765 43210");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toContainText("+919876543210");

  await dialog.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByTestId("order-status")).toBeVisible({ timeout: 60_000 });
  const [order] = await rest("/api/orders", token);
  expect(order.delivery_address.phone).toBe("+919876543210");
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
  await expect(page.getByTestId("delivered-confirmation")).toHaveCount(0);

  await stubOrder(page, craftOrder(order, "DELIVERED"));
  await page.reload();
  await expect(page.getByTestId("tracking-status")).toHaveText("Delivered");
  await expect(figure).toHaveAttribute("data-progress", "1.00");
  await expect(page.getByTestId("delivered-confirmation")).toBeVisible();
});
