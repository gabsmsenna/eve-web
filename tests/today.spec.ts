import { expect } from "@playwright/test";
import { test } from "./fixtures/database";

test("Hoje destaca o material em andamento depois de recarregar", async ({
  page,
}) => {
  await page.goto("/estudos");
  await page.getByRole("button", { name: "Adicionar material" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Título").fill("PostgreSQL na prática");
  await dialog.getByRole("combobox", { name: "Estado" }).click();
  await page.getByRole("option", { name: "Em andamento" }).click();
  await dialog.getByLabel("Próxima ação").fill("Revisar índices");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("heading", { name: "PostgreSQL na prática" }),
  ).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("Revisar índices")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Mensagem da Eve" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: /PostgreSQL na prática/ }).click();

  const item = page
    .getByRole("listitem")
    .filter({ hasText: "PostgreSQL na prática" });
  await expect(item).toHaveAttribute("data-selected", "true");
  await expect(item).toBeFocused();
  await page.reload();
  await expect(item).toBeFocused();
});
