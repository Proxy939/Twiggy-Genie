import { expect, test } from "@playwright/test";
import { groupOrder, placeOrder, shareAndJoin, signedIn, signupUser } from "./helpers";

// Group follow-ups: members track the group order, the group chats before ordering, every order has a receipt.

test("a member tracks the group order read-only", async ({ page }) => {
  const owner = await signupUser({ name: "Ravi", address_text: "14 Residency Road" });
  const friend = await signupUser({ name: "Asha" });
  const { order } = await groupOrder(owner.token, friend.token);
  await signedIn(page, friend.token);
  await page.goto(`/orders/${order.id}`);
  await expect(page.getByTestId("tracking-status")).toBeVisible();
  const receipt = page.getByTestId("receipt");
  await expect(receipt).toContainText("Added by Ravi");
  await expect(receipt).toContainText("Added by Asha");
  await expect(page.getByText("Ravi placed this group order. Only Ravi can cancel it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);
  await expect(page.getByText("The order was placed. The chat is read-only.")).toBeVisible();
  await page.goto("/orders");
  await expect(page.getByText("Group order · placed by Ravi")).toBeVisible();
});

test("the owner and a member chat before ordering", async ({ page, browser }) => {
  const owner = await signupUser({ name: "Ravi" });
  const friend = await signupUser({ name: "Asha" });
  const cartId = await shareAndJoin(owner.token, friend.token);
  await signedIn(page, owner.token);
  await page.goto("/checkout");
  const friendContext = await browser.newContext();
  const friendPage = await friendContext.newPage();
  await signedIn(friendPage, friend.token);
  await friendPage.goto(`/group/${cartId}`);

  const ownerChat = page.getByRole("region", { name: "Group chat" });
  const friendChat = friendPage.getByRole("region", { name: "Group chat" });
  await friendChat.getByLabel("Message the group").fill("Shall we add a paneer dish?");
  await friendChat.getByRole("button", { name: "Send" }).click();
  await expect(friendChat.getByText("Shall we add a paneer dish?")).toBeVisible();
  await expect(ownerChat.getByText("Shall we add a paneer dish?")).toBeVisible({ timeout: 15_000 });
  await expect(ownerChat.getByText("Asha", { exact: true })).toBeVisible();

  await ownerChat.getByLabel("Message the group").fill("Yes, add it from the menu.");
  await ownerChat.getByRole("button", { name: "Send" }).click();
  await expect(friendChat.getByText("Yes, add it from the menu.")).toBeVisible({ timeout: 15_000 });
  await expect(friendChat.getByText("Ravi", { exact: true })).toBeVisible();
  await friendContext.close();
});

test("the order page shows the receipt", async ({ page }) => {
  const { token } = await signupUser();
  const order = await placeOrder(token);
  await signedIn(page, token);
  await page.goto(`/orders/${order.id}`);
  const receipt = page.getByTestId("receipt");
  await expect(receipt).toContainText(order.id);
  await expect(receipt).toContainText("Delivery fee");
  await expect(receipt).toContainText("Pay on delivery (demo)");
  await expect(receipt).toContainText(`₹${order.total_inr.toLocaleString("en-IN")}`);
  await expect(page.getByRole("button", { name: "Download receipt" })).toBeVisible();
});
