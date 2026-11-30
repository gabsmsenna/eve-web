import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import {
  notebookWriteSchema,
  noteContentSchema,
  notePathSchema,
  noteRevisionSchema,
  vaultPathSchema,
} from "../../../lib/studies-contract";
import { LocalDashboardGuard } from "../persistence/dashboard.controller";
import { DashboardRepository } from "../persistence/dashboard.repository";
import { StudyVault } from "./study-vault.service";

const noteWrite = z.object({
  path: notePathSchema,
  content: noteContentSchema,
});
const noteEdit = noteWrite.extend({ revision: noteRevisionSchema });
const notebookEdit = notebookWriteSchema.extend({
  version: z.number().int().positive(),
});

function validate<T>(schema: z.ZodType<T>, input: unknown) {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw new BadRequestException(
      "Dados inválidos. Confira os campos e o caminho no vault.",
    );
  return parsed.data;
}

@Controller("api/studies")
@UseGuards(LocalDashboardGuard)
export class StudiesController {
  constructor(
    @Inject(DashboardRepository)
    private readonly repository: DashboardRepository,
    @Inject(StudyVault) private readonly vault: StudyVault,
  ) {}

  @Get("notebooks")
  @Header("Cache-Control", "no-store")
  notebooks() {
    return this.repository.listNotebooks();
  }

  @Post("notebooks")
  createNotebook(@Body() body: unknown) {
    return this.repository.createNotebook(validate(notebookWriteSchema, body));
  }

  @Put("notebooks/:id")
  editNotebook(@Param("id") id: string, @Body() body: unknown) {
    const { version, ...data } = validate(notebookEdit, body);
    return this.repository.updateNotebook(id, version, data);
  }

  @Post("notebooks/:id/open")
  openNotebook(@Param("id") id: string) {
    return this.repository.openNotebook(id);
  }

  @Get("vault")
  @Header("Cache-Control", "no-store")
  index() {
    return this.vault.index();
  }

  @Get("vault/note")
  @Header("Cache-Control", "no-store")
  read(@Query("path") path: unknown) {
    return this.vault.read(validate(notePathSchema, path));
  }

  @Post("vault/note")
  create(@Body() body: unknown) {
    const { path, content } = validate(noteWrite, body);
    return this.vault.write(path, content);
  }

  @Put("vault/note")
  edit(@Body() body: unknown) {
    const { path, content, revision } = validate(noteEdit, body);
    return this.vault.write(path, content, revision);
  }

  @Get("vault/image")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async image(@Query("path") path: unknown) {
    const { bytes, type } = await this.vault.image(
      validate(vaultPathSchema, path),
    );
    return new StreamableFile(bytes, { type });
  }
}
