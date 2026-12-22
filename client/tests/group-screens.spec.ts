import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { ORIGIN, rest, signedIn, signupUser } from "./helpers";
// Screenshots of the group order views at 1440x900.
// Run: $env:SCREENS=1; npx playwright test tests/group-screens.spec.ts. Output is private (git-ignored docs/).
test.skip(!process.env.SCREENS, "set SCREENS=1 to capture screenshots");
const OUT = join(__dirname, "..", "..", "docs", "design-reference", "screens", "group-orders");
const SIZE = { width: 1440, height: 900 };
async function settle(page: Page) {
  // Let the JS wireframe reveal and lazy photos finish (they don't show up in getAnimations).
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
async function shot(page: Page, name: string) {
  await settle(page);
  await page.screenshot({ path: join(OUT, `${name}-${SIZE.width}x${SIZE.height}.png`) });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
}
test("capture the group order views", async ({ browser }) => {
  test.setTimeout(300_000);
  const owner = await signupUser({ name: "Ravi", address_text: "14 Residency Road" });
  const friend = await signupUser({ name: "Asha" });
  await rest("/api/cart/items", owner.token, { dish_id: "D0001", quantity: 1 });
  const menu = await rest("/api/restaurants/R001/menu", friend.token);
  const dish = menu.dishes.find((d: { id: string; allowed_for_you: boolean }) => d.allowed_for_you && d.id !== "D0001");

  const ownerContext = await browser.newContext({ viewport: SIZE });
  await ownerContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const ownerPage = await ownerContext.newPage();
  await signedIn(ownerPage, owner.token);
  await ownerPage.goto(`${ORIGIN}/restaurants/R001`);
  const panel = ownerPage.getByTestId("cart");
  await panel.getByRole("button", { name: "Share cart" }).click();
  const url = await panel.getByLabel("Share link").inputValue();
  const { cart_id } = await rest("/api/group/join", friend.token, { token: url.split("/join/")[1] });
  await rest(`/api/group/${cart_id}/items`, friend.token, { dish_id: dish.id, quantity: 1 });
  await expect(panel.getByText("Added by Asha")).toBeVisible({ timeout: 15_000 });
  await shot(ownerPage, "share-button");

  await ownerPage.goto(`${ORIGIN}/checkout`);
  await expect(ownerPage.getByText("Added by Asha")).toBeVisible();
  await expect(ownerPage.getByRole("button", { name: /^Place order · / })).toBeEnabled();
  await shot(ownerPage, "checkout-shared");

  const guestContext = await browser.newContext({ viewport: SIZE });
  const guest = await guestContext.newPage();
  await guest.goto(url);
  await expect(guest.getByRole("heading", { name: "You're invited to a group order" })).toBeVisible();
  await shot(guest, "join-page");

  const friendContext = await browser.newContext({ viewport: SIZE });
  const friendPage = await friendContext.newPage();
  await signedIn(friendPage, friend.token);
  await friendPage.goto(`${ORIGIN}/group/${cart_id}`);
  const shared = friendPage.getByRole("complementary", { name: "Shared cart" });
  await expect(shared.getByText("Added by you")).toBeVisible();
  await expect(friendPage.getByRole("heading", { name: /^Menu from / })).toBeVisible();
  await shot(friendPage, "shared-cart");

  const preview = await rest("/api/orders/preview", owner.token, {});
  await rest("/api/orders", owner.token, { confirmation_id: preview.confirmation_id });
  await expect(friendPage.getByRole("heading", { name: "Ravi placed the order" })).toBeVisible({ timeout: 15_000 });
  await shot(friendPage, "order-placed-member");
  await Promise.all([ownerContext.close(), guestContext.close(), friendContext.close()]);
});
