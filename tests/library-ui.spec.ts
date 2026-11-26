import { expect, test } from "@playwright/test";

test("salva o estado escolhido no cadastro e na edição de um livro", async ({ page }) => {
  await page.goto("/leitura");
  await expect(page.getByRole("heading", { name: "Nenhum livro cadastrado" })).toBeVisible();

  await page.getByRole("button", { name: "Adicionar livro" }).click();
  const editor = page.getByRole("dialog");
  const status = editor.getByRole("combobox", { name: "Estado" });
  await editor.getByLabel("Título", { exact: true }).fill("O tempo e o vento");
  await expect(status).toHaveText("Na fila");
  await status.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Na fila" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Em andamento" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Em andamento");
  await editor.getByRole("button", { name: "Salvar" }).click();

  const book = page.getByRole("listitem").filter({ hasText: "O tempo e o vento" });
  await expect(book.getByText("Em andamento", { exact: true })).toBeVisible();
  await book.getByRole("button", { name: "Editar O tempo e o vento" }).click();
  await expect(status).toHaveText("Em andamento");
  await status.click();
  await page.getByRole("option", { name: "Concluído" }).click();
  await editor.getByRole("button", { name: "Salvar" }).click();

  await page.reload();
  await expect(book.getByText("Concluído", { exact: true })).toBeVisible();
  await page.getByRole("group", { name: "Filtrar por estado" }).getByRole("button", { name: "Na fila" }).click();
  await expect(page.getByRole("heading", { name: "Nenhum item neste estado" })).toBeVisible();
});
