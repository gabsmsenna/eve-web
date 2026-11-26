import { expect, test } from "@playwright/test";

test("oculta a próxima ação de livros no formulário, na lista e em Hoje", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("eve:library:v1", JSON.stringify([{
      id: "leitura-legada",
      section: "reading",
      title: "Dom Casmurro",
      status: "active",
      nextAction: "Reler o capítulo três",
      updatedAt: "2026-06-01T12:00:00.000Z",
    }]));
  });
  await page.goto("/leitura?item=leitura-legada");
  await expect(page.getByRole("heading", { name: "Dom Casmurro" })).toBeVisible();
  const coverButton = page.getByRole("button", { name: "Editar Dom Casmurro" });
  const pencil = coverButton.locator("[data-slot='book-edit-icon']");
  await expect(pencil).toHaveCSS("opacity", "0");
  await coverButton.hover();
  await expect(pencil).toHaveCSS("opacity", "1");
  await coverButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Próxima ação")).toHaveCount(0);
  await expect(dialog.getByLabel("Página atual")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(coverButton).toBeFocused();
  await expect(page.getByText(/Reler o capítulo três/)).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: /Dom Casmurro/ })).toBeVisible();
  await expect(page.getByText(/Reler o capítulo três/)).toHaveCount(0);
});

test("exibe a estante por ano de conclusão e mantém a ordem de cadastro após editar", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("eve:library:v1", JSON.stringify([
      { id: "a", title: "Dom Casmurro", completedAt: "2025-03-01", updatedAt: "2026-10-01" },
      { id: "b", title: "Quincas Borba", completedAt: "2026-02-01", updatedAt: "2026-02-01" },
      { id: "c", title: "Memórias Póstumas", updatedAt: "2026-01-01" },
    ].map(book => ({ section: "reading", status: "done", nextAction: "", ...book }))));
  });
  await page.goto("/leitura");

  const titles = page.getByRole("list", { name: "Estante de livros" }).getByRole("heading");
  await expect(titles).toHaveText(["Memórias Póstumas", "Quincas Borba", "Dom Casmurro"]);
  await page.getByRole("combobox", { name: "Ordem de cadastro" }).click();
  await page.getByRole("option", { name: "Mais antigos primeiro" }).click();
  await expect(titles).toHaveText(["Dom Casmurro", "Quincas Borba", "Memórias Póstumas"]);

  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "2025" }).click();
  await expect(titles).toHaveText(["Dom Casmurro"]);
  await page.getByRole("button", { name: "Editar Dom Casmurro" }).click();
  await page.getByRole("dialog").getByLabel("Título", { exact: true }).fill("Dom Casmurro revisado");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(titles).toHaveText(["Dom Casmurro revisado"]);

  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "Todos os anos" }).click();
  await expect(titles).toHaveText(["Dom Casmurro revisado", "Quincas Borba", "Memórias Póstumas"]);
  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "Sem data" }).click();
  await expect(titles).toHaveText(["Memórias Póstumas"]);
});

test("preenche os dados da edição pesquisada e salva a capa", async ({ page }) => {
  await page.route("https://www.googleapis.com/books/v1/volumes?*", route => route.fulfill({ status: 429 }));
  await page.route("https://openlibrary.org/search.json?*", async route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("q")).toBe("isbn:9780140328721");
    await route.fulfill({
      json: {
        docs: [{
          key: "/works/OL45804W",
          title: "Fantastic Mr Fox",
          author_name: ["Roald Dahl"],
          cover_i: 6498519,
          editions: {
            docs: [{
              key: "/books/OL7353617M",
              title: "Fantastic Mr. Fox",
              cover_i: 15152634,
              isbn: ["9780140328721"],
            }],
          },
        }],
      },
    });
  });
  await page.route("https://covers.openlibrary.org/**", route => route.fulfill({
    contentType: "image/gif",
    body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
  }));
  await page.route("https://openlibrary.org/books/OL7353617M.json", route => route.fulfill({
    json: { number_of_pages: 96 },
  }));

  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar livro" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Buscar capa por ISBN ou título").fill("978-0-14-032872-1");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await dialog.getByRole("button", { name: /Fantastic Mr\. Fox/ }).click();
  await expect(dialog.getByLabel("Título", { exact: true })).toHaveValue("Fantastic Mr. Fox");
  await expect(dialog.getByLabel("Autor")).toHaveValue("Roald Dahl");
  await expect(dialog.getByLabel("ISBN", { exact: true })).toHaveValue("9780140328721");
  await expect(dialog.getByLabel("Total de páginas")).toHaveValue("96");
  await dialog.getByRole("button", { name: "Salvar" }).click();

  await page.reload();
  await expect(page.getByRole("img", { name: "Capa de Fantastic Mr. Fox" })).toHaveAttribute(
    "src",
    "https://covers.openlibrary.org/b/id/15152634-M.jpg?default=false",
  );

  await page.getByRole("button", { name: "Editar Fantastic Mr. Fox" }).click();
  await dialog.getByLabel("Total de páginas").fill("120");
  await dialog.getByLabel("Buscar capa por ISBN ou título").fill("9780140328721");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await dialog.getByRole("button", { name: /Fantastic Mr\. Fox/ }).click();
  await expect(dialog.getByLabel("Total de páginas")).toHaveValue("120");
});

test("distingue limite de consultas de uma busca por título sem capas", async ({ page }) => {
  let attempts = 0;
  await page.route("https://openlibrary.org/search.json?*", async route => {
    expect(new URL(route.request().url()).searchParams.get("title")).toBe("Dom Casmurro");
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 429 });
      return;
    }
    await route.fulfill({ json: { docs: [] } });
  });

  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar livro" }).click();
  const dialog = page.getByRole("dialog");
  const search = dialog.getByLabel("Buscar capa por ISBN ou título");
  await search.fill("Dom Casmurro");
  await search.press("Enter");
  await expect(dialog.getByRole("status")).toContainText("O catálogo atingiu o limite de consultas");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await expect(dialog.getByRole("status")).toContainText("Nenhuma capa encontrada");
  await expect(dialog.getByLabel("Escolher capa do dispositivo")).toBeEnabled();
});
