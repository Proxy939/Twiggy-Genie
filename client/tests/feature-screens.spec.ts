import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { API, craftOrder, fulfillStream, placeOrder, rest, signedIn, signupUser, stubChat, stubOrder, text, tool } from "./helpers";

// Screenshots of the recommendations, in-chat checkout and tracking views.
// Run: $env:SCREENS=1; npx playwright test tests/feature-screens.spec.ts. Output is private (git-ignored docs/).
test.skip(!process.env.SCREENS, "set SCREENS=1 to capture screenshots");

const OUT = join(__dirname, "..", "..", "docs", "design-reference", "screens", "feature-orders");
const SIZES: [number, number][] = [
  [1440, 900],
  [1920, 1080],
];

async function settle(page: Page, map: boolean) {
  if (map) await expect(page.locator('figure[data-loaded="true"]').first()).toBeVisible({ timeout: 30_000 });
  // Let the chat's smooth scroll-to-end, the JS wireframe reveal, lazy photos and map repaints finish
  // (none of them show up in getAnimations).
  await page.waitForTimeout(1_500);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
}

async function ask(page: Page, message: string) {
  await page.getByLabel("Message Genie").fill(message);
  await page.getByLabel("Message Genie").press("Enter");
}

test("capture the feature views", async ({ page }) => {
  test.setTimeout(600_000);
  const { token } = await signupUser({ diet: "nonveg", address_text: "14 Residency Road", phone: "98765 43210" });
  const order = await placeOrder(token);
  const found = await rest(`/api/restaurants?q=${encodeURIComponent("chicken biryani")}&recommend=true`, token);
  await signedIn(page, token);

  type View = { name: string; path: string; map: boolean; prepare: () => Promise<void> };
  const views: View[] = [
    {
      name: "chat-recs",
      path: "/genie",
      map: false,
      prepare: async () => {
        await page.route(`${API}/api/chat`, (route) =>
          fulfillStream(route, [...tool("c1", "search_restaurants", { query: "chicken biryani" }, found), ...text("t1", "Here are a few picks near you.")]),
        );
        await ask(page, "best chicken biryani near me");
        await expect(page.getByRole("region", { name: /Recommended dishes|Closest matches/ })).toBeVisible();
      },
    },
    {
      name: "checkout-dialog",
      path: "/genie",
      map: false,
      prepare: async () => {
        await stubChat(page, token);
        await ask(page, "something spicy under 300");
        await expect(page.getByRole("region", { name: "Checkout" }).getByRole("button", { name: "Place order" })).toBeVisible();
      },
    },
    {
      name: "chat-tracking",
      path: "/genie",
      map: true,
      prepare: async () => {
        await stubChat(page, token);
        await ask(page, "something spicy under 300");
        await page.getByRole("region", { name: "Checkout" }).getByRole("button", { name: "Place order" }).click();
        await expect(page.getByTestId("order-status")).toBeVisible({ timeout: 30_000 });
      },
    },
    { name: "orders", path: "/orders", map: false, prepare: () => expect(page.getByRole("link", { name: new RegExp(order.restaurant.name) }).first()).toBeVisible() },
    {
      name: "order-mid-delivery",
      path: `/orders/${order.id}`,
      map: true,
      prepare: () => expect(page.getByTestId("tracking-status")).toHaveText("Out for delivery"),
    },
    {
      name: "order-delivered",
      path: `/orders/${order.id}`,
      map: true,
      prepare: () => expect(page.getByTestId("delivered-confirmation")).toBeVisible(),
    },
  ];

  for (const v of views) {
    for (const [width, height] of SIZES) {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      if (v.name === "order-mid-delivery") await stubOrder(page, craftOrder(order, "OUT_FOR_DELIVERY"));
      if (v.name === "order-delivered") await stubOrder(page, craftOrder(order, "DELIVERED"));
      await rest("/api/cart", token, undefined, "DELETE");
      await page.setViewportSize({ width, height });
      await page.goto(v.path);
      await expect(page.getByRole("banner")).toBeVisible();
      await v.prepare();
      await settle(page, v.map);
      if (v.name === "chat-tracking") await page.locator("figure[data-route]").last().evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: join(OUT, `${v.name}-${width}x${height}.png`) });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect.soft(overflow, `${v.name} at ${width}px scrolls sideways`).toBeLessThanOrEqual(0);
    }
  }
});
