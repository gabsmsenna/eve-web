import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/database";
import { requireValue } from "./fixtures/require-value";

async function connectChatGpt(page: Page, baseURL: string) {
  await page.goto("/configuracoes");
  const consent = await page.request.post("/api/eve/auth/connect", {
    headers: { Origin: baseURL },
    maxRedirects: 0,
  });
  expect(consent.status()).toBe(303);

  const authorizationUrl = new URL(
    requireValue(consent.headers().location, "ChatGPT authorization URL"),
  );
  await page.route(authorizationUrl.href, async (route) => {
    const params = new URL(route.request().url()).searchParams;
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

async function stubMicrophone(page: Page, mode: "ok" | "denied") {
  await page.addInitScript((micMode: "ok" | "denied") => {
    const fakeMediaDevices = {
      getUserMedia: async () => {
        if (micMode === "denied") {
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        return {
          getTracks: () => [{ stop: () => undefined }],
        };
      },
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: fakeMediaDevices,
    });

    class FakeMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;

      static isTypeSupported() {
        return true;
      }

      start() {
        this.state = "recording";
      }

      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob(["fake-audio-bytes"], { type: "audio/webm" }),
        });
        this.onstop?.();
      }
    }

    (
      window as unknown as { MediaRecorder: typeof FakeMediaRecorder }
    ).MediaRecorder = FakeMediaRecorder;
  }, mode);
}

test("grava comando de voz, transcreve localmente e responde com dados reais", async ({
  page,
  baseURL,
}) => {
  await stubMicrophone(page, "ok");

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

  await chat.getByRole("button", { name: "Falar com a Eve" }).click();
  await expect(chat.getByText(/Gravando/)).toBeVisible();

  await chat.getByRole("button", { name: "Enviar áudio" }).click();
  await expect(chat.getByText("Quais são meus hábitos?")).toBeVisible();
  await expect(chat.getByText(/Meditar/)).toBeVisible();
});

test("exibe aviso amigável quando a permissão de microfone é negada", async ({
  page,
  baseURL,
}) => {
  await stubMicrophone(page, "denied");
  await connectChatGpt(page, requireValue(baseURL, "Playwright base URL"));

  await page.goto("/");
  await page.getByRole("button", { name: "Abrir conversa com a Eve" }).click();
  const chat = page.getByRole("dialog", { name: "Conversa com a Eve" });

  await chat.getByRole("button", { name: "Falar com a Eve" }).click();
  await expect(chat.getByRole("alert")).toContainText(/microfone/i);
});
