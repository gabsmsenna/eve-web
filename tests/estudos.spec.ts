import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { test } from "./fixtures/database";

test("organiza, cria e edita notas do vault e retoma o caderno em Hoje", async ({
  page,
}, testInfo) => {
  const vault = process.env.EVE_TEST_VAULT_PATH ?? "";
  if (!vault) throw new Error("Vault de teste ausente.");
  await mkdir(join(vault, "Tech/AWS"), { recursive: true });
  await writeFile(
    join(vault, "Tech/AWS/IAM.md"),
    "# Identidade\n\n[[ACL de rede]]\n\n![[diagrama.png]]",
  );
  await writeFile(join(vault, "ACL de rede.md"), "# Controle de rede");
  await writeFile(join(vault, "Tech/AWS/Políticas.md"), "# Políticas");
  await writeFile(
    join(vault, "diagrama.png"),
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kp1sAAAAASUVORK5CYII=",
      "base64",
    ),
  );

  await page.goto("/estudos");
  await page.getByRole("button", { name: "Adicionar material" }).click();
  await page.getByRole("dialog").getByLabel("Título").fill("Curso de AWS");
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Estado" })
    .click();
  await page.getByRole("option", { name: "Em andamento" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Curso de AWS" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Novo caderno" }).click();
  await page.getByLabel("Título do caderno").fill("Revisão AWS");
  await page.getByLabel("Próxima ação").fill("Revisar políticas do IAM");
  await page.getByRole("button", { name: "Salvar caderno" }).click();
  await page.getByRole("button", { name: "Material do Eve" }).click();
  await page
    .getByLabel("Material do Eve")
    .selectOption({ label: "Curso de AWS" });
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Curso de AWS" }),
  ).toHaveAttribute("href", /^\/estudos\?item=/);
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Título do link").fill("Documentação AWS");
  await page
    .getByLabel("Endereço do link")
    .fill("https://docs.aws.amazon.com/iam/");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Documentação AWS" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Vincular notas" }).click();
  await page.getByLabel("Buscar notas no vault").fill("tech/aws");
  await page.getByRole("checkbox", { name: /IAM/ }).check();
  await page.getByRole("checkbox", { name: /Políticas/ }).check();
  await page.getByLabel("Buscar notas no vault").fill("");
  await expect(
    page.getByRole("checkbox", { name: /ACL de rede/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Vincular 2 notas" }).click();

  await page.getByRole("button", { name: "IAM", exact: true }).click();
  const diagram = page.getByRole("img", { name: "diagrama.png" });
  await expect
    .poll(() =>
      diagram.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBe(1);
  if (process.env.EVE_STUDY_CAPTURE)
    await page.screenshot({ path: testInfo.outputPath("caderno-desktop.png") });
  await page.getByRole("link", { name: "ACL de rede", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Controle de rede" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "ACL de rede", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Abrir no Obsidian" }),
  ).toHaveAttribute("href", /^obsidian:\/\/open/);

  await page.getByRole("button", { name: "Nova nota" }).click();
  await page.getByLabel("Título da nota").fill("Resumo");
  await page.getByLabel("Pasta no vault").selectOption("Tech/AWS");
  await page.getByLabel("Markdown").fill("# Resumo da revisão");
  await page.getByRole("button", { name: "Prévia" }).click();
  await expect(
    page.getByRole("heading", { name: "Resumo da revisão" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByRole("button", { name: "Editar nota" })).toBeVisible();
  const file = join(vault, "Tech/AWS/Resumo.md");
  expect(await readFile(file, "utf8")).toBe("# Resumo da revisão");

  await page.getByRole("button", { name: "Editar nota" }).click();
  await page.getByLabel("Markdown").fill("# Rascunho na Eve");
  await writeFile(file, "# Alterado no Obsidian");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByRole("alert")).toContainText("alterada");
  await expect(page.getByLabel("Markdown")).toHaveValue("# Rascunho na Eve");
  await expect(page.getByLabel("Versão do vault")).toHaveValue(
    "# Alterado no Obsidian",
  );
  expect(await readFile(file, "utf8")).toBe("# Alterado no Obsidian");
  if (process.env.EVE_STUDY_CAPTURE) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark" });
    const editor = page.getByRole("region", {
      name: "Leitura e edição de notas",
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(390);
    await editor.screenshot({ path: testInfo.outputPath("editor-mobile.png") });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await page.getByRole("button", { name: "Salvar meu rascunho" }).click();
  await expect(
    page.getByRole("heading", { name: "Rascunho na Eve" }),
  ).toBeVisible();
  expect(await readFile(file, "utf8")).toBe("# Rascunho na Eve");
  await writeFile(file, "# Revisado no Obsidian");
  await page.getByRole("button", { name: "Resumo", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Revisado no Obsidian" }),
  ).toBeVisible();

  await rename(file, join(vault, "Resumo movido.md"));
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Curso de AWS/ })).toBeVisible();
  await page.getByRole("link", { name: /Revisão AWS/ }).click();
  await expect(
    page.getByRole("heading", { name: "Revisão AWS" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resumo", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Nota indisponível");
  await page.getByRole("button", { name: "Religar nota" }).click();
  await page.getByRole("radio", { name: /Resumo movido/ }).check();
  await page.getByRole("button", { name: "Salvar vínculo" }).click();
  await expect(
    page.getByRole("heading", { name: "Revisado no Obsidian" }),
  ).toBeVisible();
});

test("recusa sobrescrever uma nota existente e mantém o arquivo original", async ({
  request,
}) => {
  const vault = process.env.EVE_TEST_VAULT_PATH ?? "";
  if (!vault) throw new Error("Vault de teste ausente.");
  const file = join(vault, "Existente.md");
  await writeFile(file, "Original");
  const response = await request.post("/api/studies/vault/note", {
    data: { path: "Existente.md", content: "Substituição" },
  });
  expect(response.status()).toBe(409);
  expect(await readFile(file, "utf8")).toBe("Original");
});

test("só aceita uma gravação quando duas abas editam a mesma revisão", async ({
  request,
}) => {
  const vault = process.env.EVE_TEST_VAULT_PATH ?? "";
  if (!vault) throw new Error("Vault de teste ausente.");
  const path = "Duas abas.md";
  const file = join(vault, path);
  await writeFile(file, "Original");
  const original = await request.get("/api/studies/vault/note", {
    params: { path },
  });
  expect(original.ok()).toBe(true);
  const { revision } = await original.json();
  const responses = await Promise.all(
    ["Edição A", "Edição B"].map((content) =>
      request.put("/api/studies/vault/note", {
        data: { path, revision, content },
      }),
    ),
  );
  expect(responses.map((result) => result.status()).sort()).toEqual([200, 409]);
  const saved = await responses.find((result) => result.ok())?.json();
  const rejected = await responses.find((result) => !result.ok())?.json();
  expect(rejected.current).toEqual(saved);
  expect(await readFile(file, "utf8")).toBe(saved.content);
});
