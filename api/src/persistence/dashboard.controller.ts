import {
  BadRequestException,
  Body,
  type CanActivate,
  Controller,
  Delete,
  type ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Inject,
  Injectable,
  Param,
  Patch,
  Post,
  Put,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import type { ZodType } from "zod";
import { habitSchema } from "../../../lib/habits";
import { readingNoteSchema } from "../../../lib/library";
import {
  completionSchema,
  libraryWriteSchema,
  progressSchema,
} from "../../../lib/persistence-contract";
import { DashboardRepository } from "./dashboard.repository";

@Injectable()
export class LocalDashboardGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const { host, origin } = headers;
    if (
      !host ||
      !/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(host) ||
      (origin && origin !== `http://${host}`)
    ) {
      throw new ForbiddenException();
    }
    return true;
  }
}

function validate<T>(schema: ZodType<T>, input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException("Dados inválidos.");
  return result.data;
}

@Controller("api/data")
@UseGuards(LocalDashboardGuard)
export class DashboardController {
  constructor(
    @Inject(DashboardRepository)
    private readonly repository: DashboardRepository,
  ) {}

  @Get()
  @Header("Cache-Control", "no-store")
  load() {
    return this.repository.load();
  }

  @Post("habits")
  addHabit(@Body() body: unknown) {
    return this.repository.addHabit(validate(habitSchema, body));
  }

  @Patch("habits/:id/completion")
  completeHabit(@Param("id") id: string, @Body() body: unknown) {
    const { day, completed } = validate(completionSchema, body);
    return this.repository.completeHabit(id, day, completed);
  }

  @Post("library")
  createLibrary(@Body() body: unknown) {
    return this.repository.writeLibrary(
      validate(libraryWriteSchema, body),
      "create",
    );
  }

  @Post("library/import")
  @HttpCode(204)
  async importLibrary(@Body() body: unknown) {
    await this.repository.writeLibrary(
      validate(libraryWriteSchema, body),
      "import",
    );
  }

  @Put("library/:id")
  editLibrary(@Param("id") id: string, @Body() body: unknown) {
    const write = validate(libraryWriteSchema, body);
    if (id !== write.item.id) throw new BadRequestException();
    return this.repository.writeLibrary(write, "edit");
  }

  @Patch("library/:id/progress")
  updateProgress(@Param("id") id: string, @Body() body: unknown) {
    return this.repository.updateProgress(
      id,
      validate(progressSchema, body).currentPage,
    );
  }

  @Post("library/:id/notes")
  addReadingNote(@Param("id") id: string, @Body() body: unknown) {
    return this.repository.addReadingNote(
      id,
      validate(readingNoteSchema, body),
    );
  }

  @Delete("library/:id")
  @HttpCode(204)
  deleteLibrary(@Param("id") id: string) {
    return this.repository.deleteLibrary(id);
  }

  @Get("library/:id/cover/:coverId")
  @Header("Cross-Origin-Resource-Policy", "same-origin")
  @Header(
    "Content-Security-Policy",
    "sandbox; default-src 'none'; style-src 'unsafe-inline'",
  )
  @Header("X-Content-Type-Options", "nosniff")
  @Header("Cache-Control", "no-store")
  async readCover(@Param("id") id: string, @Param("coverId") coverId: string) {
    const { cover, cover_type } = await this.repository.readCover(id, coverId);
    return new StreamableFile(cover, { type: cover_type });
  }
}
