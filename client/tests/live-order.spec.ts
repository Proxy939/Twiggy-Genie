import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signedIn, signupUser } from "./helpers";

// One real run against already-running servers with AI keys and SIM_SPEED=10 (live calls cost money):
// $env:LIVE_E2E=1; npx playwright test tests/live-order.spec.ts --reporter=line
test.skip(!process.env.LIVE_E2E, "set LIVE_E2E=1 to talk to the real Genie");

const OUT = join(__dirname, "..", "..", "docs", "design-reference", "screens", "feature-orders");

test("live: recommend, add, check out, order it, track to delivered", async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const { token } = await signupUser({ diet: "nonveg", city: "Bengaluru", address_text: "14 Residency Road" });
  await signedIn(page, token);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/genie");
  const composer = page.getByLabel("Message Genie");
  const send = async (msg: string) => {
    await expect(composer).toBeEnabled({ timeout: 120_000 });
    await composer.fill(msg);
    await composer.press("Enter");
  };

  await send("best chicken biryani near me");
  const recs = page.getByRole("region", { name: /Recommended dishes|Closest matches/ }).last();
  await expect(recs).toBeVisible({ timeout: 120_000 });
  await recs.getByRole("button", { name: /^Add / }).first().click();
  await expect(page.getByTestId("cart").getByText("Total")).toBeVisible({ timeout: 30_000 });

  await send("I'm done, check out");
  const dialog = page.getByRole("region", { name: "Checkout" }).last();
  await expect(dialog.getByRole("button", { name: "Place order" })).toBeVisible({ timeout: 120_000 });
  await dialog.getByLabel("Phone (optional)").fill("98765 43210");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toContainText("+919876543210");

  await send("order it");
  const status = page.getByTestId("order-status").last();
  await expect(status).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("delivered-confirmation").last()).toBeVisible({ timeout: 5 * 60_000 });
  await expect(page.locator("figure[data-route]").last()).toHaveAttribute("data-progress", "1.00", { timeout: 5_000 });
  await status.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(OUT, "live-delivered-1440x900.png") });

  await page.getByRole("link", { name: "Track order" }).last().click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  await expect(page.getByTestId("delivered-confirmation")).toBeVisible();
});
