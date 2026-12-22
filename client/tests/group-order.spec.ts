import { expect, test } from "@playwright/test";
import { rest, signedIn, signupUser } from "./helpers";
// Group order: the owner shares the cart at checkout, a signed-out friend opens the link, signs in,
// adds a dish from the shared cart page, and the owner places one order holding both people's dishes.
test("share, join, add and place a group order", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const owner = await signupUser({ name: "Ravi", address_text: "14 Residency Road" });
  const friendUser = await signupUser({ name: "Asha" });
  await rest("/api/cart/items", owner.token, { dish_id: "D0001", quantity: 1 });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await signedIn(page, owner.token);
  await page.goto("/checkout");
  await page.getByRole("button", { name: "Share cart" }).click();
  const link = page.getByLabel("Share link");
  await expect(link).toHaveValue(/\/join\/[\w-]{43,}$/);
  const url = await link.inputValue();

  const friendContext = await browser.newContext();
  const friend = await friendContext.newPage();
  await friend.goto(url);
  await expect(friend.getByRole("heading", { name: "You're invited to a group order" })).toBeVisible();
  await friend.getByRole("main").getByRole("link", { name: "Sign in" }).click();
  await friend.getByLabel("Email").fill(friendUser.email);
  await friend.getByLabel("Password").fill("e2e-pass-1234");
  await friend.getByRole("button", { name: "Sign in" }).click();
  // Sign-in (argon2) and join can take over 5 s when the whole suite shares one API process.
  await expect(friend).toHaveURL(/\/group\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  await expect(friend.getByRole("heading", { name: "Ravi's group order" })).toBeVisible();
  await friend.getByRole("button", { name: /^Add (?!one more)/ }).first().click();
  const shared = friend.getByRole("complementary", { name: "Shared cart" });
  await expect(shared.getByText("Added by you")).toBeVisible();
  await expect(shared.getByText("Added by Ravi")).toBeVisible();

  // The owner's checkout picks the friend's dish up by polling, then previews the new total.
  await expect(page.getByText("Added by Asha")).toBeVisible({ timeout: 15_000 });
  const total = (await rest("/api/cart", owner.token)).total_inr as number;
  const place = page.getByRole("button", { name: `Place order · ₹${total.toLocaleString("en-IN")}` });
  await expect(place).toBeEnabled();
  await place.click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  const orderId = page.url().split("/").pop()!;
  const order = await rest(`/api/orders/${orderId}`, owner.token);
  expect(order.items).toHaveLength(2);

  await expect(friend.getByRole("heading", { name: "Ravi placed the order" })).toBeVisible({ timeout: 15_000 });
  await friendContext.close();
});
