import { expect, test } from "@playwright/test";

test("Agenda distingue dia vazio, falha de carregamento e calendário desconectado", async ({
  page,
}) => {
  await page.route("**/api/google-calendar/events?*", async (route) => {
    const date = new URL(route.request().url()).searchParams.get("date");
    const results = {
      "2026-01-15": { status: "ready", events: [] },
      "2026-01-22": { status: "unavailable" },
    };
    const json = results[date as keyof typeof results] ?? {
      status: "disconnected",
    };
    await route.fulfill({ json });
  });

  await page.goto("/agenda?data=2026-01-15");
  const settingsLink = page.getByRole("link", {
    name: "Ver configurações de integração",
  });
  await expect(page.getByText("Sem compromissos neste dia")).toBeVisible();
  await expect(settingsLink).toHaveCount(0);

  const nextWeek = page
    .getByRole("group", { name: "Navegação da semana" })
    .getByRole("link", { name: "Próxima semana" });
  await nextWeek.click();
  await expect(page.getByRole("alert")).toHaveText(
    "Não foi possível atualizar os compromissos",
  );
  await expect(settingsLink).toHaveAttribute("href", "/configuracoes");

  await nextWeek.click();
  await expect(page.getByRole("status")).toHaveText(
    "Google Calendar não conectado",
  );
  await expect(settingsLink).toBeVisible();
});
