import { defineConfig } from "@playwright/test";

// Smoke test: `npm run build && npm run test:e2e`. Needs Postgres (twiggy-pg) running.
// Starts the API (fast order lifecycle) and the built client unless they already run.
// PW_API_PORT / PW_WEB_PORT run the suite beside dev servers; build with NEXT_PUBLIC_API_URL to match.
const API_PORT = process.env.PW_API_PORT ?? "8000";
const WEB_PORT = process.env.PW_WEB_PORT ?? "3000";

export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  use: { baseURL: `http://localhost:${WEB_PORT}`, channel: process.env.PW_CHANNEL ?? "msedge" },
  webServer: [
    {
      command: `${process.platform === "win32" ? ".venv\\Scripts\\python" : ".venv/bin/python"} -m uvicorn app.main:app --port ${API_PORT}`,
      cwd: "../server",
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: true,
      env: { SIM_SPEED: "30", SARVAM_API_KEY: "", GEMINI_API_KEY: "", CORS_ORIGINS: `http://localhost:${WEB_PORT}` },
    },
    { command: `npx next start -p ${WEB_PORT}`, url: `http://localhost:${WEB_PORT}`, reuseExistingServer: true },
  ],
});
