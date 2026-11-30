import { expect } from "@playwright/test";
import { test } from "./fixtures/database";

test("registra hábitos por dia, atualiza a meta semanal e recupera o histórico", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-05-30T02:30:00Z"));
  await page.goto("/habitos");

  await expect(
    page.getByRole("heading", { name: "sexta-feira, 29 de maio" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Adicionar hábito" }).click();
  await page.getByLabel("Nome do hábito").fill("Musculação");
  await page.getByLabel("Dias por semana").fill("3");
  await page.getByRole("button", { name: "Salvar hábito" }).click();

  const training = page.getByRole("checkbox", { name: "Musculação" });
  await expect(page.getByText("0/2 na semana")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /sábado, 30 de maio/ }),
  ).toBeDisabled();
  await training.focus();
  await page.keyboard.press("Space");
  await expect(training).toBeChecked();
  await expect(page.getByText("1/2 na semana")).toBeVisible();

  await page.getByRole("link", { name: /quinta-feira, 28 de maio/ }).click();
  await expect(training).toHaveCount(0);
  await expect(
    page.getByText("Nenhum hábito estava cadastrado neste dia."),
  ).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-06-02T15:00:00Z"));
  await page.getByRole("link", { name: "Hoje", exact: true }).last().click();
  await expect(training).not.toBeChecked();
  await page.getByRole("link", { name: /segunda-feira, 1 de junho/ }).click();
  await training.check();
  await expect(page.getByText("1/3 na semana")).toBeVisible();

  await page.reload();
  await expect(training).toBeChecked();
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Hoje" })
    .click();
  const today = page.getByRole("region", { name: "Hábitos de hoje" });
  await expect(
    today.getByRole("checkbox", { name: "Musculação" }),
  ).not.toBeChecked();
  await today.getByRole("checkbox", { name: "Musculação" }).check();
  await today.getByRole("link", { name: "Ver hábitos" }).click();
  await expect(training).toBeChecked();
  await expect(page.getByText("2/3 na semana")).toBeVisible();
  await training.uncheck();
  await expect(page.getByText("1/3 na semana")).toBeVisible();
});

test("o gráfico mensal sobe e desce conforme o total de hábitos concluídos a cada dia", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-05-01T15:00:00Z"));
  await page.goto("/habitos");

  for (const name of ["Corrida", "Leitura"]) {
    await page.getByRole("button", { name: "Adicionar hábito" }).click();
    await page.getByLabel("Nome do hábito").fill(name);
    await page.getByRole("button", { name: "Salvar hábito" }).click();
  }
  await page.getByRole("checkbox", { name: "Corrida" }).check();
  await expect(page.getByText("1 de 2 realizados neste dia")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-05-03T15:00:00Z"));
  await page.reload();
  await page.getByRole("checkbox", { name: "Corrida" }).check();
  await page.getByRole("checkbox", { name: "Leitura" }).check();

  const report = page.getByRole("region", { name: "Desempenho mensal" });
  const points = report.locator("circle.recharts-line-dot");
  await expect(points).toHaveCount(3);
  const y = await points.evaluateAll((circles) =>
    circles.map((circle) => Number(circle.getAttribute("cy"))),
  );
  expect(y[0]).toBeLessThan(y[1]);
  expect(y[2]).toBeLessThan(y[0]);

  await points.nth(1).hover();
  await expect(report.getByText("2 de maio")).toBeVisible();
  await expect(report.getByText("0 hábitos realizados")).toBeVisible();

  await points.nth(2).hover();
  await expect(report.getByText("3 de maio")).toBeVisible();
  await expect(report.getByText("2 hábitos realizados")).toBeVisible();

  await page.getByRole("checkbox", { name: "Leitura" }).uncheck();
  await expect
    .poll(() => points.nth(2).getAttribute("cy"))
    .toBe(await points.nth(0).getAttribute("cy"));

  await report.getByRole("button", { name: "Mês anterior" }).click();
  await expect(
    report.getByText("Nenhum hábito estava cadastrado neste mês."),
  ).toBeVisible();
  await report.getByRole("button", { name: "Próximo mês" }).click();
  await expect(points).toHaveCount(3);
  await expect(
    report.getByRole("button", { name: "Próximo mês" }),
  ).toBeDisabled();
});
