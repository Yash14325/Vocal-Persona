import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  workers: 1,
  expect: { timeout: 10000 },
  use: {
    baseURL: "http://127.0.0.1:5174",
    channel: process.env.CHROME_CHANNEL || "chrome",
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
    reducedMotion: "reduce",
  },
  webServer: [
    {
      command:
        (process.platform === "win32"
          ? "..\\.venv\\Scripts\\python.exe"
          : "../.venv/bin/python") +
        " -m uvicorn api:app --host 127.0.0.1 --port 18923",
      cwd: "../backend",
      env: {
        LOCAL_ONLY: "true",
        HF_HUB_OFFLINE: "1",
        RAG_BACKEND: "keyword",
        SESSION_DB: "../frontend/test-results/browser.sqlite3",
      },
      url: "http://127.0.0.1:18923/health",
      timeout: 90000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5174 --strictPort",
      env: { VITE_API_BASE_URL: "http://127.0.0.1:18923" },
      url: "http://127.0.0.1:5174",
      timeout: 60000,
    },
  ],
});
