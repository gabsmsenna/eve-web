import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:3017",
    launchOptions: { executablePath: process.env.EVE_CHROMIUM_PATH },
  },
  webServer: {
    command: "pnpm start --port 3017",
    url: "http://127.0.0.1:3017",
  },
});
