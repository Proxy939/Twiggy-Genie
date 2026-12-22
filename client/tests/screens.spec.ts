import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { rest, signedIn, signupUser, stubChat } from "./helpers";

// Viewport screenshots for the visual QA. Run: $env:SCREENS=1; npx playwright test tests/screens.spec.ts
// Output is private (git-ignored docs/): screens/ holds the two graded sizes, screens/extra/ the rest.
test.skip(!process.env.SCREENS, "set SCREENS=1 to capture screenshots");

const OUT = join(__dirname, "..", "..", "docs", "design-reference", "screens");
const SIZES: [number, number, string][] = [
  [1440, 900, OUT],
  [1920, 1080, OUT],
  [1366, 768, join(OUT, "extra")],
  [1600, 900, join(OUT, "extra")],
  [1024, 768, join(OUT, "extra")],
  [820, 1180, join(OUT, "extra")],
  [390, 844, join(OUT, "extra")],
];

type View = { name: string; path: string; prepare?: (page: Page) => Promise<void> };

async function askGenie(page: Page, token: string, scope: Locator, openPanel: boolean) {
  await rest("/api/cart", token, undefined, "DELETE"); // otherwise each size adds one more of the same dish
  if (openPanel) await page.getByRole("banner").getByRole("button", { name: "Ask Genie" }).click();
  const composer = scope.getByLabel("Message Genie");
  await composer.fill("Something spicy under ₹300 that arrives in 30 minutes");
  await composer.press("Enter");
  await expect(scope.getByRole("button", { name: "Confirm order" })).toBeVisible({ timeout: 30_000 });
}

test("capture every view at every size", async ({ page }) => {
  test.setTimeout(1_200_000);
  const { token } = await signupUser({ city: "Bengaluru", diet: "nonveg", allergens: ["peanut"], address_text: "14 Residency Road" });

  const first = (await rest("/api/restaurants?limit=1", token)).results[0].id as string;
  const menu = await rest(`/api/restaurants/${first}/menu`, token);
  const dish = menu.dishes.find((d: { allowed_for_you: boolean }) => d.allowed_for_you);
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 1, replace_cart: true });
  const preview = await rest("/api/orders/preview", token, {});
  const order = await rest("/api/orders", token, { confirmation_id: preview.confirmation_id });
  // Leave two lines in the cart so the header badge and cart columns have content.
  await rest("/api/cart/items", token, { dish_id: dish.id, quantity: 2 });
  const second = menu.dishes.find((d: { id: string; allowed_for_you: boolean }) => d.allowed_for_you && d.id !== dish.id);
  if (second) await rest("/api/cart/items", token, { dish_id: second.id, quantity: 1 });
  await signedIn(page, token);

  const views: View[] = [
    { name: "home", path: "/home", prepare: (p) => expect(p.getByRole("heading", { name: "Top rated" })).toBeVisible() },
    {
      name: "discovery",
      path: "/home",
      prepare: async (p) => {
        await expect(p.getByRole("heading", { name: "Top rated" })).toBeVisible();
        // Cuisine tiles at the top of the view, under the sticky header, with the first rails below.
        await p.getByRole("navigation", { name: "Cuisines" }).evaluate((el) => {
          const header = document.querySelector("header")!.offsetHeight;
          window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - header - 24);
        });
      },
    },
    { name: "listing", path: "/restaurants" },
    { name: "detail", path: `/restaurants/${first}` },
    {
      // Mid-menu: the sticky chip row (below xl) or rail must stay above the dish cards scrolling under it.
      name: "detail-scrolled",
      path: `/restaurants/${first}`,
      prepare: async (p) => {
        const second = p.locator("main section[id^='g-']").nth(1);
        await second.waitFor();
        await second.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 160));
      },
    },
    {
      name: "customization",
      path: `/restaurants/${first}`,
      prepare: async (p) => {
        await p.getByRole("main").getByRole("button", { name: dish.name, exact: true }).click();
        await expect(p.getByRole("dialog", { name: dish.name })).toBeVisible();
      },
    },
    // Before the Genie rows, which replace the cart: this still has the two lines added above.
    {
      name: "cart",
      path: "/restaurants",
      prepare: async (p) => {
        await p.getByRole("banner").getByRole("button", { name: /^Cart, [1-9]/ }).click();
        await expect(p.getByRole("dialog", { name: "Your cart" })).toBeVisible();
      },
    },
    { name: "checkout", path: "/checkout", prepare: (p) => expect(p.getByRole("button", { name: /^Place order/ })).toBeEnabled() },
    { name: "tracking", path: `/orders/${order.id}`, prepare: (p) => expect(p.getByTestId("tracking-status")).toBeVisible() },
    { name: "profile", path: "/profile" },
    { name: "login", path: "/login" },
    { name: "signup", path: "/signup" },
    // Genie views use the stubbed stream (no AI keys); it replaces the cart with one real dish.
    { name: "genie-panel", path: "/restaurants", prepare: (p) => askGenie(p, token, p.getByRole("dialog", { name: "Genie" }), true) },
    { name: "genie-page", path: "/genie", prepare: (p) => askGenie(p, token, p.getByRole("main"), false) },
  ];
  await stubChat(page, token);

  const only = process.env.VIEWS?.split(","); // e.g. VIEWS=checkout,tracking re-shoots just those
  for (const v of views.filter((v) => !only || only.includes(v.name))) {
    for (const [width, height, dir] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto(v.path);
      await expect(page.getByRole("banner")).toBeVisible();
      await v.prepare?.(page);
      // Tracking keeps an SSE stream open, so network idle may never come.
      await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }); // next dev's indicator bubble
      // Dialogs fade and pop in; capture them at rest.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await page.screenshot({ path: join(dir, `${v.name}-${width}x${height}.png`) });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect.soft(overflow, `${v.name} at ${width}px scrolls sideways`).toBeLessThanOrEqual(0);
    }
  }
});
