import { expect } from "@playwright/test";
import { test } from "./fixtures/database";

test("salva o estado escolhido no cadastro e na edição de um livro", async ({
  page,
}) => {
  await page.goto("/leitura");
  await expect(
    page.getByRole("heading", { name: "Nenhuma leitura concluída" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  const editor = page.getByRole("dialog");
  const status = editor.getByRole("combobox", { name: "Estado" });
  await editor.getByLabel("Título", { exact: true }).fill("O tempo e o vento");
  await expect(status).toHaveText("Na fila");
  await status.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Na fila" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Em andamento" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Em andamento");
  await editor.getByRole("button", { name: "Salvar" }).click();

  const book = page
    .getByRole("listitem")
    .filter({ hasText: "O tempo e o vento" });
  await book
    .getByRole("button", { name: "Ver detalhes de O tempo e o vento" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await expect(status).toHaveText("Em andamento");
  await status.click();
  await page.getByRole("option", { name: "Concluído" }).click();
  await editor.getByRole("button", { name: "Salvar" }).click();

  await expect(editor).toBeHidden();
  await page.reload();
  await book
    .getByRole("button", { name: "Ver detalhes de O tempo e o vento" })
    .click();
  await expect(editor.getByText("Concluído", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("group", { name: "Filtrar por estado" })
    .getByRole("button", { name: "Na fila" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Nenhuma leitura nesta estante" }),
  ).toBeVisible();
});
