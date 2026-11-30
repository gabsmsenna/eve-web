import { expect, test } from "@playwright/test";
import { requireValue } from "./fixtures/require-value";

test("conecta o Google Calendar e exibe compromissos até a desconexão", async ({
  page,
  baseURL,
}) => {
  await page.goto("/configuracoes");
  await expect(
    page.getByRole("button", { name: "Conectar Google Calendar", exact: true }),
  ).toBeVisible();

  const consent = await page.request.post("/api/google-calendar/connect", {
    headers: { Origin: requireValue(baseURL, "Playwright base URL") },
    maxRedirects: 0,
  });
  expect(consent.status()).toBe(303);

  const authorizationUrl = new URL(
    requireValue(consent.headers().location, "Google authorization URL"),
  );
  expect(authorizationUrl.origin).toBe("https://accounts.google.com");
  await page.route(authorizationUrl.href, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("redirect_uri")).toBe(
      baseURL + "/api/google-calendar/callback",
    );
    expect(params.get("code_challenge_method")).toBe("S256");
    const redirectUri = requireValue(
      params.get("redirect_uri"),
      "Google callback URL",
    );
    const callback = new URL(redirectUri);
    callback.searchParams.set("code", "test-calendar-code");
    callback.searchParams.set(
      "state",
      requireValue(params.get("state"), "OAuth state"),
    );
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });

  await page.goto(authorizationUrl.href);
  await expect(page.getByText("Conectado", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Hoje", exact: true }).click();
  await expect(
    page.getByText(/^Compromisso de \d{4}-\d{2}-\d{2}$/),
  ).toBeVisible();

  await page.goto("/agenda?data=2026-01-15");
  await expect(page).toHaveTitle("Agenda · Eve");
  const eventSummary = page
    .locator("summary")
    .filter({ hasText: "Compromisso de 2026-01-15" });
  await expect(eventSummary).toBeVisible();
  await expect(page.getByText("Sala 12")).toBeHidden();
  await eventSummary.press("Enter");
  await expect(page.getByText("Sala 12")).toBeVisible();
  await expect(
    page.getByText("Levar documentos & crachá. Chegar mais cedo."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Entrar na videochamada" }),
  ).toHaveAttribute("href", "https://meet.google.com/teste");
  await expect(
    page.getByRole("link", { name: "Abrir no Google Calendar" }),
  ).toHaveAttribute(
    "href",
    "https://calendar.google.com/calendar/event?eid=teste",
  );
  await page.getByRole("link", { name: "Próxima semana" }).click();
  await expect(page.getByText("Compromisso de 2026-01-22")).toBeVisible();
  await expect(
    page.locator("summary").filter({ hasText: "Compromisso de 2026-01-22" }),
  ).toHaveCount(0);
  await expect(page.getByText("Compromisso de 2026-01-15")).toHaveCount(0);

  await page.getByRole("link", { name: "Configurações" }).click();
  await page
    .getByRole("button", { name: "Desconectar Google Calendar" })
    .click();
  await expect(page.getByRole("status")).toHaveText(
    "Google Calendar desconectado.",
  );
  await expect(
    page.getByRole("button", { name: "Conectar Google Calendar", exact: true }),
  ).toBeVisible();
});
