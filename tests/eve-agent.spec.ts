import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test, testDatabaseUrl } from "./fixtures/database";
import { requireValue } from "./fixtures/require-value";

const { Pool } = createRequire(resolve(__dirname, "../api/package.json"))("pg");

async function connectChatGpt(page: Page, baseURL: string) {
  await page.goto("/configuracoes");
  await expect(
    page.getByRole("button", { name: "Conectar ChatGPT", exact: true }),
  ).toBeVisible();

  const consent = await page.request.post("/api/eve/auth/connect", {
    headers: { Origin: baseURL },
    maxRedirects: 0,
  });
  expect(consent.status()).toBe(303);

  const authorizationUrl = new URL(
    requireValue(consent.headers().location, "ChatGPT authorization URL"),
  );
  expect(authorizationUrl.origin).toBe("https://auth.openai.com");
  await page.route(authorizationUrl.href, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("redirect_uri")).toBe(baseURL + "/api/eve/auth/callback");
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("ext_agent_host_id")).toMatch(
      /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    const redirectUri = requireValue(
      params.get("redirect_uri"),
      "ChatGPT callback URL",
    );
    const callback = new URL(redirectUri);
    callback.searchParams.set("code", "test-chatgpt-code");
    callback.searchParams.set(
      "state",
      requireValue(params.get("state"), "OAuth state"),
    );
    callback.searchParams.set("client_id", "oaiapp_test_client");
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });

  await page.goto(authorizationUrl.href);
  await expect(page.getByText("Conectado", { exact: true })).toBeVisible();
  await page.unroute(authorizationUrl.href);
}

test("pet Eve abre e fecha o modal compacto sem bloquear o painel", async ({
  page,
}) => {
  await page.goto("/");

  const petButton = page.getByRole("button", {
    name: "Abrir conversa com a Eve",
  });
  await expect(petButton).toBeVisible();
  await petButton.click();

  const dialog = page.getByRole("dialog", { name: "Conversa com a Eve" });
  await expect(dialog).toBeVisible();

  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport)
    throw new Error("A conversa e a viewport precisam estar visíveis.");
  expect(box.width).toBeLessThan(viewport.width * 0.6);
  expect(box.height).toBeLessThan(viewport.height * 0.85);

  await expect(dialog.getByText(/Conecte sua conta ChatGPT/i)).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: /Configurações/i }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("agente Eve consulta dados reais, propõe escrita com confirmação e persiste por até 7 dias", async ({
  page,
  baseURL,
}) => {
  await page.goto("/habitos");
  await page.getByRole("button", { name: "Adicionar hábito" }).click();
  await page.getByLabel("Nome do hábito").fill("Meditar");
  await page.getByRole("button", { name: "Salvar hábito" }).click();
  await expect(page.getByText("Meditar")).toBeVisible();

  await connectChatGpt(page, requireValue(baseURL, "Playwright base URL"));

  await page.goto("/habitos");
  await page.getByRole("button", { name: "Abrir conversa com a Eve" }).click();
  const chat = page.getByRole("dialog", { name: "Conversa com a Eve" });
  await expect(chat).toBeVisible();

  const input = chat.getByLabel("Mensagem para a Eve");
  await input.fill("Quais são meus hábitos?");
  await chat.getByRole("button", { name: "Enviar" }).click();
  await expect(chat.getByText(/Meditar/)).toBeVisible();

  await input.fill("Marque o hábito Meditar como feito hoje");
  await chat.getByRole("button", { name: "Enviar" }).click();

  const confirmButton = chat.getByRole("button", { name: "Confirmar" });
  await expect(confirmButton).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /Meditar/ }),
  ).not.toBeChecked();

  await confirmButton.click();
  await expect(chat.getByText(/Ação confirmada/i)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Meditar/ })).toBeChecked();

  await page.reload();
  await page.getByRole("button", { name: "Abrir conversa com a Eve" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Conversa com a Eve" })
      .getByText("Quais são meus hábitos?"),
  ).toBeVisible();

  const pool = new Pool({ connectionString: testDatabaseUrl });
  try {
    await pool.query(
      "UPDATE eve_chat_conversations SET expires_at = now() - interval '1 minute'",
    );
  } finally {
    await pool.end();
  }

  await page.reload();
  await page.getByRole("button", { name: "Abrir conversa com a Eve" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Conversa com a Eve" })
      .getByText("Quais são meus hábitos?"),
  ).toHaveCount(0);
});
