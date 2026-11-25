import { expect, test } from "@playwright/test";

test("conecta o Google Calendar e exibe compromissos até a desconexão", async ({ page, baseURL }) => {
  await page.goto("/configuracoes");
  await expect(page.getByRole("button", { name: "Conectar Google Calendar", exact: true })).toBeVisible();

  const consent = await page.request.post("/api/google-calendar/connect", {
    headers: { Origin: baseURL! },
    maxRedirects: 0,
  });
  expect(consent.status()).toBe(303);

  const authorizationUrl = new URL(consent.headers().location!);
  expect(authorizationUrl.origin).toBe("https://accounts.google.com");
  await page.route(authorizationUrl.href, async route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("redirect_uri")).toBe(baseURL + "/api/google-calendar/callback");
    expect(params.get("code_challenge_method")).toBe("S256");
    const callback = new URL(params.get("redirect_uri")!);
    callback.searchParams.set("code", "test-calendar-code");
    callback.searchParams.set("state", params.get("state")!);
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });

  await page.goto(authorizationUrl.href);
  await expect(page.getByText("Conectado", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Hoje", exact: true }).click();
  await expect(page.getByText(/^Compromisso de \d{4}-\d{2}-\d{2}$/)).toBeVisible();

  await page.goto("/agenda?data=2026-01-15");
  await expect(page).toHaveTitle("Agenda · Eve");
  await expect(page.getByText("Compromisso de 2026-01-15")).toBeVisible();
  await page.getByRole("link", { name: "Próxima semana" }).click();
  await expect(page.getByText("Compromisso de 2026-01-22")).toBeVisible();
  await expect(page.getByText("Compromisso de 2026-01-15")).toHaveCount(0);

  await page.getByRole("link", { name: "Configurações" }).click();
  await page.getByRole("button", { name: "Desconectar Google Calendar" }).click();
  await expect(page.getByRole("status")).toHaveText("Google Calendar desconectado.");
  await expect(page.getByRole("button", { name: "Conectar Google Calendar", exact: true })).toBeVisible();
});
