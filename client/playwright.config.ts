import { defineConfig } from "@playwright/test";

// Smoke test: `npm run build && npm run test:e2e`. Needs Postgres (twiggy-pg) running.
// Starts the API (fast order lifecycle) and the built client unless they already run.
export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  use: { baseURL: "http://localhost:3000", channel: process.env.PW_CHANNEL ?? "msedge" },
  webServer: [
    {
      command: process.platform === "win32" ? ".venv\\Scripts\\python -m uvicorn app.main:app --port 8000" : ".venv/bin/python -m uvicorn app.main:app --port 8000",
      cwd: "../server",
      url: "http://localhost:8000/api/health",
      reuseExistingServer: true,
      env: { SIM_SPEED: "30", SARVAM_API_KEY: "", GEMINI_API_KEY: "" },
    },
    { command: "npx next start -p 3000", url: "http://localhost:3000", reuseExistingServer: true },
  ],
});
