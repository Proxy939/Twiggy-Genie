import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { API, groupOrder, ORIGIN, rest, shareAndJoin, signedIn, signupUser } from "./helpers";
// Screenshots of the group follow-ups at 1440x900: member tracking, group chat with a stubbed Genie reply, receipt.
// Run: $env:SCREENS=1; npx playwright test tests/group-followups-screens.spec.ts. Output is private (git-ignored docs/).
test.skip(!process.env.SCREENS, "set SCREENS=1 to capture screenshots");
const OUT = join(__dirname, "..", "..", "docs", "design-reference", "screens", "group-followups");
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
test("capture the group follow-up views", async ({ browser }) => {
  test.setTimeout(300_000);
  const context = await browser.newContext({ viewport: SIZE });
  const page = await context.newPage();

  // Group chat on the member's page, with a Genie reply added to the real messages.
  const owner = await signupUser({ name: "Ravi", address_text: "14 Residency Road", phone: "98765 43210" });
  const friend = await signupUser({ name: "Asha" });
  const cartId = await shareAndJoin(owner.token, friend.token);
  const dishes = (await rest("/api/restaurants/R001/menu", friend.token)).dishes as { id: string; name: string; allowed_for_you: boolean }[];
  const first = dishes.find((d) => d.id === "D0001")!.name;
  const [a, b] = [...new Set(dishes.filter((d) => d.allowed_for_you && d.id !== "D0001").map((d) => d.name))];
  await rest(`/api/group/${cartId}/messages`, owner.token, { body: `I've added ${first}. What do you want?` });
  await rest(`/api/group/${cartId}/messages`, friend.token, { body: "@genie anything mild and veg here?" });
  await page.route(`${API}/api/group/${cartId}/messages`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const res = await route.fetch();
    const chat = await res.json();
    chat.messages.push({
      id: 1e9,
      sender_name: "Genie",
      mine: false,
      genie: true,
      body: `Try ${a} or ${b}. Both suit your vegetarian diet. Add them from the menu on this page.`,
      created_at: new Date().toISOString(),
    });
    return route.fulfill({ response: res, json: chat });
  });
  await signedIn(page, friend.token);
  await page.goto(`${ORIGIN}/group/${cartId}`);
  const chat = page.getByRole("region", { name: "Group chat" });
  await expect(chat.getByText("Genie", { exact: true })).toBeVisible();
  await chat.scrollIntoViewIfNeeded();
  await shot(page, "group-chat");
  await page.unroute(`${API}/api/group/${cartId}/messages`);
  await context.close();

  // A member's view of the group order, then the owner's receipt.
  const owner2 = await signupUser({ name: "Ravi", address_text: "14 Residency Road", phone: "98765 43210" });
  const friend2 = await signupUser({ name: "Asha" });
  const { order } = await groupOrder(owner2.token, friend2.token);
  const friendContext = await browser.newContext({ viewport: SIZE });
  const friendPage = await friendContext.newPage();
  await signedIn(friendPage, friend2.token);
  await friendPage.goto(`${ORIGIN}/orders/${order.id}`);
  await expect(friendPage.getByTestId("tracking-status")).toBeVisible();
  await shot(friendPage, "member-tracking");
  await friendContext.close();

  const ownerContext = await browser.newContext({ viewport: SIZE });
  const ownerPage = await ownerContext.newPage();
  await signedIn(ownerPage, owner2.token);
  await ownerPage.goto(`${ORIGIN}/orders/${order.id}`);
  const receipt = ownerPage.getByTestId("receipt");
  await expect(receipt).toContainText("Added by Asha");
  await receipt.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await shot(ownerPage, "receipt");
  await ownerPage.emulateMedia({ media: "print" });
  await shot(ownerPage, "receipt-print");
  await ownerContext.close();
});
