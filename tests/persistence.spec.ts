import { expect } from "@playwright/test";
import { test } from "./fixtures/database";
import { requireValue } from "./fixtures/require-value";

test("importa dados legados e abre a mesma biblioteca e os mesmos hábitos em outro navegador", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.route("**/legacy-setup", (route) =>
    route.fulfill({ contentType: "text/html", body: "" }),
  );
  await page.goto("/legacy-setup");
  await page.evaluate(async () => {
    const legacyCover = new Blob(
      [
        Uint8Array.from(
          atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"),
          (character) => character.charCodeAt(0),
        ),
      ],
      { type: "image/gif" },
    );
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("eve-library-covers", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("covers");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("covers", "readwrite");
      transaction.objectStore("covers").put(legacyCover, "capa-importada");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();

    localStorage.setItem(
      "eve:library:v1",
      JSON.stringify([
        {
          id: "livro-importado",
          section: "reading",
          title: "A hora da estrela",
          status: "active",
          nextAction: "",
          coverId: "capa-importada",
          updatedAt: "2026-05-29T12:00:00.000Z",
        },
      ]),
    );
    localStorage.setItem(
      "eve:habits:v1",
      JSON.stringify([
        {
          id: "habito-importado",
          name: "Alongamento",
          weeklyGoal: 3,
          startDate: "2026-05-29",
          completedDates: ["2026-05-29"],
        },
      ]),
    );
  });
  await page.goto("/leitura");
  await expect(
    page.getByRole("heading", { name: "A hora da estrela" }),
  ).toBeVisible();

  const freshBrowser = await browser.newContext({ baseURL });
  try {
    const freshPage = await freshBrowser.newPage();
    await freshPage.goto("/leitura");
    await expect(
      freshPage.getByRole("heading", { name: "A hora da estrela" }),
    ).toBeVisible();
    const cover = freshPage.getByRole("img", {
      name: "Capa de A hora da estrela",
    });
    await expect(cover).toBeVisible();
    const coverSrc = requireValue(
      await cover.getAttribute("src"),
      "cover source",
    );
    const coverResponse = await freshPage.request.get(coverSrc);
    expect(
      coverResponse.ok(),
      `Resposta da capa: ${coverResponse.status()}`,
    ).toBeTruthy();
    expect((await coverResponse.body()).toString("base64")).toBe(
      "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    );
    await freshPage.goto("/habitos?data=2026-05-29");
    await expect(
      freshPage.getByRole("checkbox", { name: "Alongamento" }),
    ).toBeChecked();
  } finally {
    await freshBrowser.close();
  }

  expect(
    await page.evaluate(() => localStorage.getItem("eve:library:v1")),
  ).toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem("eve:habits:v1")),
  ).toBeNull();
});

test("persiste uma capa enviada, mantém a imagem após editar e exclui o arquivo com o livro", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/leitura");
  await page.getByRole("button", { name: "Adicionar leitura" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Título", { exact: true }).fill("Livro com capa");
  const image = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    "base64",
  );
  await editor.getByLabel("Escolher capa do dispositivo").setInputFiles({
    name: "capa.gif",
    mimeType: "image/gif",
    buffer: image,
  });
  await editor.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(editor).toBeHidden();

  const freshBrowser = await browser.newContext({ baseURL });
  try {
    const freshPage = await freshBrowser.newPage();
    await freshPage.goto("/leitura");
    const cover = freshPage.getByRole("img", {
      name: "Capa de Livro com capa",
    });
    await expect(cover).toBeVisible();
    const coverPath = requireValue(
      await cover.getAttribute("src"),
      "cover source",
    );
    const response = await freshPage.request.get(coverPath);
    expect(response.ok()).toBeTruthy();
    expect(await response.body()).toEqual(image);

    await freshPage
      .getByRole("button", { name: "Ver detalhes de Livro com capa" })
      .click();
    const details = freshPage.getByRole("dialog");
    await details.getByRole("button", { name: "Editar", exact: true }).click();
    await details.getByLabel("Título", { exact: true }).fill("Livro revisado");
    await details.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(
      freshPage.getByRole("img", { name: "Capa de Livro revisado" }),
    ).toHaveAttribute("src", coverPath);

    await freshPage
      .getByRole("button", { name: "Ver detalhes de Livro revisado" })
      .click();
    await details.getByRole("button", { name: "Editar", exact: true }).click();
    await details.getByRole("button", { name: "Excluir", exact: true }).click();
    await details.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(details).toBeHidden();
    expect((await freshPage.request.get(coverPath)).status()).toBe(404);
  } finally {
    await freshBrowser.close();
  }
});
