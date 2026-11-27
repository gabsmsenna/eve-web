import { createRequire } from "node:module";
import { resolve } from "node:path";
import { test as base } from "@playwright/test";

export const testDatabaseUrl = process.env.EVE_TEST_DATABASE_URL ?? "postgresql://eve:eve-local@127.0.0.1:5435/eve_test";

if (new URL(testDatabaseUrl).pathname !== "/eve_test") {
  throw new Error("Os testes precisam de um banco separado chamado eve_test.");
}

const { Pool } = createRequire(resolve(__dirname, "../../api/package.json"))("pg");

export const test = base.extend<{ database: void }>({
  database: [async ({}, use) => {
    const pool = new Pool({ connectionString: testDatabaseUrl });
    try {
      await pool.query("TRUNCATE eve_habits, eve_library RESTART IDENTITY");
      await pool.query(`
        DO $$
        BEGIN
          IF to_regclass('eve_chat_conversations') IS NOT NULL THEN
            TRUNCATE eve_chat_conversations CASCADE;
          END IF;
        END $$;
      `);
      await use();
    } finally {
      await pool.end();
    }
  }, { auto: true }],
});
