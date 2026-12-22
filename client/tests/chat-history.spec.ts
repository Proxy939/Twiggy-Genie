import { expect, test, type Page } from "@playwright/test";
import { API, cors, fulfillStream, signupUser, text } from "./helpers";

// Send a message, sign out, sign in again: Genie reopens the same chat with its messages.
// /api/chat is stubbed (no model keys), so the history endpoints serve what the stub was sent;
// the server side of history and its ownership checks are covered by server/tests/agent/test_chat_history.py.
const SAID = "something light for lunch";
const REPLY = "Try the curd rice at Chaat Hub 1.";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-pass-1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/home");
}

test("chat history comes back after signing out and in", async ({ page }) => {
  const { email } = await signupUser();
  const stored: { id: string; messages: object[] }[] = [];
  await page.route(`${API}/api/chat`, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = route.request().postDataJSON();
    stored.unshift({
      id: body.id,
      messages: [body.messages.at(-1), { id: "a1", role: "assistant", parts: [{ type: "text", text: REPLY }] }],
    });
    return fulfillStream(route, text("t1", REPLY));
  });
  await page.route(
    (url) => url.pathname.startsWith("/api/chats"),
    (route) => {
      const headers = { ...cors, "access-control-allow-methods": "GET" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const path = new URL(route.request().url()).pathname;
      const now = new Date().toISOString();
      const body = path === "/api/chats"
        ? stored.map((c) => ({ id: c.id, created_at: now, last_message_at: now, title: SAID }))
        : stored.find((c) => path === `/api/chats/${c.id}/messages`)?.messages;
      return route.fulfill({ status: body ? 200 : 404, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
    },
  );

  await signIn(page, email);
  await page.goto("/genie");
  const composer = page.getByLabel("Message Genie");
  await composer.fill(SAID);
  await composer.press("Enter");
  await expect(page.getByText(REPLY)).toBeVisible();

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  expect(await page.evaluate(() => localStorage.getItem("twiggy.chat"))).toBeNull();

  await signIn(page, email);
  await page.goto("/genie");
  const log = page.getByRole("log", { name: "Conversation" });
  await expect(log.getByText(SAID)).toBeVisible();
  await expect(log.getByText(REPLY)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("twiggy.chat"))).toBe(stored[0].id);

  await page.getByRole("button", { name: "New chat" }).click();
  await expect(log.getByText(SAID)).toBeHidden();
  await page.getByRole("button", { name: "Past chats" }).click();
  await page.getByRole("navigation", { name: "Past chats" }).getByRole("button", { name: new RegExp(SAID) }).click();
  await expect(log.getByText(REPLY)).toBeVisible();
});
