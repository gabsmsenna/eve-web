import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";
import { testDatabaseUrl } from "./tests/fixtures/database";

const webPort = process.env.EVE_TEST_WEB_PORT ?? "3017";
const apiPort = process.env.EVE_TEST_API_PORT ?? "3018";
const baseURL = "http://127.0.0.1:" + webPort;
if (process.env.TEST_WORKER_INDEX === undefined) {
  const vault = mkdtempSync(join(tmpdir(), "eve-study-vault-"));
  process.env.EVE_TEST_VAULT_PATH = vault;
  process.once("exit", () => rmSync(vault, { recursive: true, force: true }));
}
const testVault = process.env.EVE_TEST_VAULT_PATH;
if (!testVault) throw new Error("Vault temporário de testes ausente.");

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.EVE_CHROMIUM_PATH },
  },
  webServer: [
    {
      command:
        "node --import ./tests/fixtures/mock-google.mjs api/dist/api/src/main.js",
      url: `http://127.0.0.1:${apiPort}/api/data`,
      env: {
        EVE_API_PORT: apiPort,
        EVE_DATABASE_URL: testDatabaseUrl,
        EVE_OBSIDIAN_VAULT_PATH: testVault,
        EVE_GOOGLE_CALENDAR_ORIGIN: baseURL,
        GOOGLE_CALENDAR_CLIENT_ID: "eve-test-client",
        GOOGLE_CALENDAR_CLIENT_SECRET: "eve-test-secret",
        EVE_CHATGPT_ORIGIN: baseURL,
        EVE_CHATGPT_COOKIE_SECRET: "eve-chatgpt-test-secret",
        EVE_AGENT_PROVIDER: "mock",
      },
    },
    {
      command: "pnpm start --port " + webPort,
      url: baseURL,
      env: { EVE_API_PORT: apiPort },
    },
  ],
});
