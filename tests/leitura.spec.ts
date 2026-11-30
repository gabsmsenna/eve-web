import { expect } from "@playwright/test";
import { todayInEve } from "../lib/dates";
import { test } from "./fixtures/database";

test("busca capas de 20th Century Boys e salva a edição brasileira com capa própria", async ({
  page,
}) => {
  const cover = "https://example.com/panini/20th-century-boys-01.jpg";
  await page.route("https://example.com/panini/**", (route) =>
    route.fulfill({
      contentType: "image/gif",
      body: Buffer.from(
        "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        "base64",
      ),
    }),
  );
  await page.route("https://openlibrary.org/search.json?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("q") === "isbn:9786525933672") {
      await route.fulfill({ json: { docs: [] } });
      return;
    }
    expect(params.get("title")).toBe("20th Century Boys");
    await route.fulfill({
      json: {
        docs: [
          {
            key: "/works/OL19763188W",
            title: "20th Century Boys",
            author_name: ["Naoki Urasawa"],
            editions: {
              docs: [
                {
                  key: "/books/OL26976190M",
                  title: "20th Century Boys",
                  cover_i: 10521307,
                  publisher: ["VIZ Media"],
                  language: ["eng"],
                  isbn: ["9781421599618"],
                },
              ],
            },
          },
        ],
      },
    });
  });

  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Tipo de leitura" }).click();
  await page.getByRole("option", { name: "Mangá" }).click();
  const search = dialog.getByLabel("Buscar capa por ISBN ou título");
  await search.fill("Twenty Century Boys");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await expect(
    dialog.getByRole("button", { name: /VIZ Media.*inglês/i }),
  ).toBeVisible();
  await search.fill("9786525933672");
  await search.press("Enter");
  await expect(dialog.getByRole("status")).toContainText(
    "Nenhuma capa encontrada",
  );

  await dialog.getByLabel("Título", { exact: true }).fill("20th Century Boys");
  await dialog.getByLabel("Volume", { exact: true }).fill("1");
  await dialog
    .getByLabel("Edição", { exact: true })
    .fill("Definitiva · Panini");
  await dialog.getByLabel("ISBN", { exact: true }).fill("9786525933672");
  await dialog.getByLabel("Total de páginas").fill("416");
  await dialog.getByLabel("Página atual").fill("42");
  await dialog.getByRole("combobox", { name: "Estado" }).click();
  await page.getByRole("option", { name: "Em andamento" }).click();
  await dialog.getByLabel("Link da imagem da capa").fill(cover);
  await dialog.getByRole("button", { name: "Usar link" }).click();
  await expect(
    dialog.getByRole("img", { name: "Prévia da capa" }),
  ).toHaveAttribute("src", cover);
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toBeHidden();

  const volumeOne = page.getByRole("button", {
    name: /Ver detalhes de 20th Century Boys.*Vol\. 1/,
  });
  await volumeOne.click();
  await dialog.getByRole("button", { name: "Adicionar nota" }).click();
  await dialog.getByLabel("Texto da nota").fill("**Pista do primeiro volume**");
  await dialog.getByRole("button", { name: "Salvar nota" }).click();
  await expect(dialog.getByText("Pista do primeiro volume")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  await dialog.getByRole("combobox", { name: "Tipo de leitura" }).click();
  await page.getByRole("option", { name: "Mangá" }).click();
  await dialog.getByLabel("Título", { exact: true }).fill("20th Century Boys");
  await dialog.getByLabel("Volume", { exact: true }).fill("2");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await expect(
    page.getByRole("img", { name: "Capa de 20th Century Boys" }),
  ).toHaveAttribute("src", cover);
  await volumeOne.click();
  await expect(dialog.getByText("Página 42 de 416")).toBeVisible();
  await expect(
    dialog.locator("strong").getByText("Pista do primeiro volume"),
  ).toBeVisible();
  await expect(
    dialog.getByText("Definitiva · Panini", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(
    dialog.getByRole("combobox", { name: "Tipo de leitura" }),
  ).toHaveText("Mangá");
  await expect(dialog.getByLabel("Volume", { exact: true })).toHaveValue("1");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Na fila" }).click();
  await page
    .getByRole("button", { name: /Ver detalhes de 20th Century Boys.*Vol\. 2/ })
    .click();
  await expect(
    dialog.getByText("Nenhuma nota de leitura ainda."),
  ).toBeVisible();
});

test("guarda notas datadas e mantém a formatação Markdown após reabrir a estante", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "eve:library:v1",
      JSON.stringify(
        [
          { id: "com-notas", title: "A hora da estrela" },
          { id: "sem-notas", title: "Água viva" },
        ].map((book) => ({
          section: "reading",
          status: "active",
          nextAction: "",
          updatedAt: "2026-11-01",
          ...book,
        })),
      ),
    );
  });
  await page.goto("/leitura");
  await page
    .getByRole("button", { name: "Ver detalhes de A hora da estrela" })
    .click();
  const dialog = page.getByRole("dialog");
  const notes = dialog.getByRole("list", { name: "Notas de leitura" });

  await dialog.getByRole("button", { name: "Adicionar nota" }).click();
  await expect(dialog.getByLabel("Data da nota")).toHaveValue(todayInEve());
  await dialog.getByLabel("Data da nota").fill("2026-11-13");
  await dialog
    .getByLabel("Texto da nota")
    .fill(
      "A primeira página muda de sentido na releitura.\nVoltar a esse trecho.",
    );
  await dialog.getByRole("button", { name: "Salvar nota" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);

  await dialog.getByRole("button", { name: "Adicionar nota" }).click();
  await dialog.getByLabel("Data da nota").fill("2026-11-09");
  await dialog
    .getByLabel("Texto da nota")
    .fill(
      [
        "    trecho do capítulo",
        "",
        "# Voz do narrador",
        "",
        "Anotar a **mudança de tom**.",
        "",
        "- Relê o início",
        "- Compara com o final",
        "",
        "[Ficha do livro](https://example.com/livro)",
        "",
        "<strong>HTML literal</strong>",
      ].join("\n"),
    );
  await dialog.getByRole("button", { name: "Salvar nota" }).click();
  await expect(
    notes.getByRole("heading", { name: "Voz do narrador" }),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Editar", exact: true }).click();
  await dialog
    .getByLabel("Título", { exact: true })
    .fill("A hora da estrela, edição anotada");
  await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(dialog).toBeHidden();

  const otherBrowser = await browser.newPage({ baseURL });
  await otherBrowser.goto("/leitura");
  await otherBrowser
    .getByRole("button", {
      name: "Ver detalhes de A hora da estrela, edição anotada",
    })
    .click();
  const savedNotes = otherBrowser.getByRole("list", {
    name: "Notas de leitura",
  });
  const postIts = savedNotes.locator(":scope > li");
  await expect(postIts).toHaveCount(2);
  await expect(postIts.first()).toHaveText(
    /13 de nov\. de 2026.*A primeira página muda de sentido na releitura\.\s+Voltar a esse trecho\./s,
  );
  const markdownNote = postIts.last();
  await expect(markdownNote.locator("time")).toHaveAttribute(
    "datetime",
    "2026-11-09",
  );
  await expect(
    markdownNote.getByRole("heading", { name: "Voz do narrador" }),
  ).toBeVisible();
  await expect(markdownNote.locator("pre code")).toHaveText(
    "trecho do capítulo",
  );
  await expect(markdownNote.locator("strong")).toHaveText("mudança de tom");
  await expect(markdownNote.getByRole("listitem")).toHaveText([
    "Relê o início",
    "Compara com o final",
  ]);
  await expect(
    markdownNote.getByRole("link", { name: "Ficha do livro" }),
  ).toHaveAttribute("href", "https://example.com/livro");
  await expect(
    markdownNote.getByText("<strong>HTML literal</strong>"),
  ).toBeVisible();
  await otherBrowser.keyboard.press("Escape");
  await otherBrowser
    .getByRole("button", { name: "Ver detalhes de Água viva" })
    .click();
  await expect(
    otherBrowser.getByText("Nenhuma nota de leitura ainda."),
  ).toBeVisible();
  await otherBrowser.close();
});

test("oculta a próxima ação de livros no formulário, na lista e em Hoje", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "eve:library:v1",
      JSON.stringify([
        {
          id: "leitura-legada",
          section: "reading",
          title: "Dom Casmurro",
          status: "active",
          author: "Machado de Assis",
          startedAt: "2026-06-01",
          totalPages: 200,
          currentPage: 40,
          notes: "Notas sobre a narração",
          nextAction: "Reler o capítulo três",
          updatedAt: "2026-06-01T12:00:00.000Z",
        },
      ]),
    );
  });
  await page.goto("/leitura?item=leitura-legada");
  await expect(
    page.getByRole("heading", { name: "Dom Casmurro" }),
  ).toBeVisible();
  const shelf = page.getByRole("list", { name: "Estante de leituras" });
  await expect(shelf.getByText("Machado de Assis")).toHaveCount(0);
  await expect(shelf.getByText("Página 40 de 200")).toHaveCount(0);
  await expect(shelf.getByLabel("Atualizar página")).toHaveCount(0);
  const coverButton = page.getByRole("button", {
    name: "Ver detalhes de Dom Casmurro",
  });
  const pencil = coverButton.locator("[data-slot='book-edit-icon']");
  await expect(pencil).toHaveCSS("opacity", "0");
  await coverButton.hover();
  await expect(pencil).toHaveCSS("opacity", "1");
  await coverButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Dom Casmurro");
  await expect(dialog.getByText("Machado de Assis")).toBeVisible();
  await expect(dialog.getByText("Página 40 de 200")).toBeVisible();
  await expect(dialog.getByText("Notas sobre a narração")).toBeVisible();
  await dialog.getByLabel("Atualizar página").fill("50");
  const [progressResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url().endsWith("/progress"),
    ),
    dialog.getByRole("button", { name: "Salvar" }).click(),
  ]);
  expect(progressResponse.ok(), await progressResponse.text()).toBeTruthy();
  await expect(dialog.getByText("Página 50 de 200")).toBeVisible();
  await dialog.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(dialog.getByLabel("Próxima ação")).toHaveCount(0);
  await expect(dialog.getByLabel("Página atual")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(coverButton).toBeFocused();
  await expect(page.getByText(/Reler o capítulo três/)).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: /Dom Casmurro/ })).toBeVisible();
  await expect(page.getByText(/Reler o capítulo três/)).toHaveCount(0);
});

test("exibe a estante por ano de conclusão e mantém a ordem de cadastro após editar", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "eve:library:v1",
      JSON.stringify(
        [
          {
            id: "a",
            title: "Dom Casmurro",
            completedAt: "2025-03-01",
            updatedAt: "2026-10-01",
          },
          {
            id: "b",
            title: "Quincas Borba",
            completedAt: "2026-02-01",
            updatedAt: "2026-02-01",
          },
          { id: "c", title: "Memórias Póstumas", updatedAt: "2026-01-01" },
        ].map((book) => ({
          section: "reading",
          status: "done",
          nextAction: "",
          ...book,
        })),
      ),
    );
  });
  await page.goto("/leitura");

  const titles = page
    .getByRole("list", { name: "Estante de leituras" })
    .getByRole("heading");
  await expect(titles).toHaveText([
    "Memórias Póstumas",
    "Quincas Borba",
    "Dom Casmurro",
  ]);
  await page.getByRole("combobox", { name: "Ordem de cadastro" }).click();
  await page.getByRole("option", { name: "Mais antigos primeiro" }).click();
  await expect(titles).toHaveText([
    "Dom Casmurro",
    "Quincas Borba",
    "Memórias Póstumas",
  ]);

  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "2025" }).click();
  await expect(titles).toHaveText(["Dom Casmurro"]);
  await page
    .getByRole("button", { name: "Ver detalhes de Dom Casmurro" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Título", { exact: true })
    .fill("Dom Casmurro revisado");
  const [saveResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().includes("/api/data/library/"),
    ),
    page.getByRole("button", { name: "Salvar", exact: true }).click(),
  ]);
  expect(saveResponse.ok(), await saveResponse.text()).toBeTruthy();
  await expect(titles).toHaveText(["Dom Casmurro revisado"]);

  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "Todos os anos" }).click();
  await expect(titles).toHaveText([
    "Dom Casmurro revisado",
    "Quincas Borba",
    "Memórias Póstumas",
  ]);
  await page.getByRole("combobox", { name: "Ano de conclusão" }).click();
  await page.getByRole("option", { name: "Sem data" }).click();
  await expect(titles).toHaveText(["Memórias Póstumas"]);
});

test("preenche os dados da edição pesquisada e salva a capa", async ({
  page,
}) => {
  await page.route("https://www.googleapis.com/books/v1/volumes?*", (route) =>
    route.fulfill({ status: 429 }),
  );
  await page.route("https://openlibrary.org/search.json?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("q")).toBe("isbn:9780140328721");
    await route.fulfill({
      json: {
        docs: [
          {
            key: "/works/OL45804W",
            title: "Fantastic Mr Fox",
            author_name: ["Roald Dahl"],
            cover_i: 6498519,
            editions: {
              docs: [
                {
                  key: "/books/OL7353617M",
                  title: "Fantastic Mr. Fox",
                  cover_i: 15152634,
                  isbn: ["9780140328721"],
                },
              ],
            },
          },
        ],
      },
    });
  });
  await page.route("https://covers.openlibrary.org/**", (route) =>
    route.fulfill({
      contentType: "image/gif",
      body: Buffer.from(
        "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        "base64",
      ),
    }),
  );
  await page.route("https://openlibrary.org/books/OL7353617M.json", (route) =>
    route.fulfill({
      json: { number_of_pages: 96 },
    }),
  );

  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Buscar capa por ISBN ou título")
    .fill("978-0-14-032872-1");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await dialog.getByRole("button", { name: /Fantastic Mr\. Fox/ }).click();
  await expect(dialog.getByLabel("Título", { exact: true })).toHaveValue(
    "Fantastic Mr. Fox",
  );
  await expect(dialog.getByLabel("Autor")).toHaveValue("Roald Dahl");
  await expect(dialog.getByLabel("ISBN", { exact: true })).toHaveValue(
    "9780140328721",
  );
  await expect(dialog.getByLabel("Total de páginas")).toHaveValue("96");
  await dialog.getByRole("button", { name: "Salvar" }).click();

  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Capa de Fantastic Mr. Fox" }),
  ).toHaveAttribute(
    "src",
    "https://covers.openlibrary.org/b/id/15152634-M.jpg?default=false",
  );

  await page
    .getByRole("button", { name: "Ver detalhes de Fantastic Mr. Fox" })
    .click();
  await dialog.getByRole("button", { name: "Editar", exact: true }).click();
  await dialog.getByLabel("Total de páginas").fill("120");
  await dialog
    .getByLabel("Buscar capa por ISBN ou título")
    .fill("9780140328721");
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await dialog.getByRole("button", { name: /Fantastic Mr\. Fox/ }).click();
  await expect(dialog.getByLabel("Total de páginas")).toHaveValue("120");
});

test("distingue limite de consultas de uma busca por título sem capas", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("https://openlibrary.org/search.json?*", async (route) => {
    expect(new URL(route.request().url()).searchParams.get("title")).toBe(
      "Dom Casmurro",
    );
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 429 });
      return;
    }
    await route.fulfill({ json: { docs: [] } });
  });

  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  const dialog = page.getByRole("dialog");
  const search = dialog.getByLabel("Buscar capa por ISBN ou título");
  await search.fill("Dom Casmurro");
  await search.press("Enter");
  await expect(dialog.getByRole("status")).toContainText(
    "O catálogo atingiu o limite de consultas",
  );
  await dialog.getByRole("button", { name: "Buscar capa" }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "Nenhuma capa encontrada",
  );
  await expect(dialog.getByLabel("Escolher capa do dispositivo")).toBeEnabled();
});
