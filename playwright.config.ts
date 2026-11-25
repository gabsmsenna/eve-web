import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3017";
const apiPort = "3018";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.EVE_CHROMIUM_PATH },
  },
  webServer: [
    {
      command: "node --import ./tests/fixtures/mock-google.mjs api/dist/api/src/main.js",
      url: `http://127.0.0.1:${apiPort}/api/google-calendar/connection`,
      env: {
        EVE_API_PORT: apiPort,
        EVE_GOOGLE_CALENDAR_ORIGIN: baseURL,
        GOOGLE_CALENDAR_CLIENT_ID: "eve-test-client",
        GOOGLE_CALENDAR_CLIENT_SECRET: "eve-test-secret",
      },
    },
    {
      command: "pnpm start --port 3017",
      url: baseURL,
      env: { EVE_API_PORT: apiPort },
    },
  ],
});
