import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Pool } from "pg";
import { todayInEve } from "../../../lib/dates";
import type { Habit } from "../../../lib/habits";
import type { LibraryItem, ReadingNote } from "../../../lib/library";
import {
  type Dashboard,
  type LibraryWrite,
  maxCoverBytes,
} from "../../../lib/persistence-contract";
import type { Notebook, NotebookWrite } from "../../../lib/studies-contract";

const notebookColumns =
  "data || jsonb_build_object('id', id, 'version', version, 'openedAt', opened_at) AS notebook";

@Injectable()
export class DashboardRepository implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DashboardRepository.name);
  private readonly pool = new Pool({
    connectionString:
      process.env.EVE_DATABASE_URL ??
      "postgresql://eve:eve-local@127.0.0.1:5434/eve",
    connectionTimeoutMillis: 5_000,
  });

  async onModuleInit() {
    this.pool.on("error", (error) => this.logger.error(error.message));
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS eve_habits (
        position bigint GENERATED ALWAYS AS IDENTITY,
        id text PRIMARY KEY,
        data jsonb NOT NULL
      );
      CREATE TABLE IF NOT EXISTS eve_library (
        position bigint GENERATED ALWAYS AS IDENTITY,
        id text PRIMARY KEY,
        data jsonb,
        cover bytea,
        cover_type text
      );
      CREATE TABLE IF NOT EXISTS eve_study_notebooks (
        id text PRIMARY KEY,
        data jsonb NOT NULL,
        version integer NOT NULL DEFAULT 1,
        opened_at timestamptz
      );
    `);
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async load() {
    const { rows } = await this.pool.query<Dashboard>(`
      SELECT
        COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM eve_habits), '[]') AS habits,
        COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM eve_library WHERE data IS NOT NULL), '[]') AS library
    `);
    return rows[0];
  }

  async addHabit(habit: Habit) {
    const { rows } = await this.pool.query<{ data: Habit }>(
      `
      INSERT INTO eve_habits (id, data) VALUES ($1, $2)
      ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
      RETURNING data
    `,
      [habit.id, habit],
    );
    return rows[0].data;
  }

  async listNotebooks() {
    const { rows } = await this.pool.query<{ notebook: Notebook }>(
      `SELECT ${notebookColumns} FROM eve_study_notebooks ORDER BY opened_at DESC NULLS LAST, data->>'title', id`,
    );
    return rows.map(({ notebook }) => notebook);
  }

  async createNotebook(data: NotebookWrite) {
    const { rows } = await this.pool.query<{ notebook: Notebook }>(
      `INSERT INTO eve_study_notebooks (id, data) VALUES ($1, $2) RETURNING ${notebookColumns}`,
      [randomUUID(), data],
    );
    return rows[0].notebook;
  }

  async updateNotebook(id: string, version: number, data: NotebookWrite) {
    const { rows } = await this.pool.query<{ notebook: Notebook }>(
      `UPDATE eve_study_notebooks SET data = $3, version = version + 1
       WHERE id = $1 AND version = $2 RETURNING ${notebookColumns}`,
      [id, version, data],
    );
    if (!rows[0])
      throw new ConflictException(
        "O caderno mudou em outra aba. Recarregue para tentar novamente.",
      );
    return rows[0].notebook;
  }

  async openNotebook(id: string) {
    const result = await this.pool.query(
      "UPDATE eve_study_notebooks SET opened_at = clock_timestamp() WHERE id = $1",
      [id],
    );
    if (!result.rowCount) throw new NotFoundException("Caderno indisponível.");
    return { id };
  }

  async completeHabit(id: string, day: string, completed: boolean) {
    if (day > todayInEve()) throw new BadRequestException();
    const { rows } = await this.pool.query<{ data: Habit }>(
      `
      UPDATE eve_habits
      SET data = jsonb_set(data, '{completedDates}',
        ((data->'completedDates') - $2::text) ||
        CASE WHEN $3::boolean THEN jsonb_build_array($2::text) ELSE '[]'::jsonb END)
      WHERE id = $1 AND data->>'startDate' <= $2
      RETURNING data
    `,
      [id, day, completed],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0].data;
  }

  async writeLibrary(
    { item, cover }: LibraryWrite,
    mode: "create" | "edit" | "import",
  ) {
    const bytes = cover ? Buffer.from(cover.base64, "base64") : null;
    if (
      bytes &&
      (!item.coverId || bytes.length === 0 || bytes.length > maxCoverBytes)
    ) {
      throw new BadRequestException();
    }

    if (mode === "edit") {
      const { rows } = await this.pool.query<{ data: LibraryItem }>(
        `
        UPDATE eve_library
        SET data = $2::jsonb || jsonb_build_object('readingNotes', COALESCE(data->'readingNotes', '[]'::jsonb)),
            cover = CASE
              WHEN $3::bytea IS NOT NULL THEN $3
              WHEN data->>'coverId' = $2::jsonb->>'coverId' THEN cover
            END,
            cover_type = CASE
              WHEN $3::bytea IS NOT NULL THEN $4
              WHEN data->>'coverId' = $2::jsonb->>'coverId' THEN cover_type
            END
        WHERE id = $1 AND data IS NOT NULL
          AND ($2::jsonb->>'coverId' IS NULL OR $3::bytea IS NOT NULL OR data->>'coverId' = $2::jsonb->>'coverId')
        RETURNING data
      `,
        [item.id, item, bytes, cover?.type],
      );
      if (!rows[0]) throw new ConflictException();
      return rows[0].data;
    }

    if (item.coverId && !bytes) throw new BadRequestException();
    const { rows } = await this.pool.query<{ data: LibraryItem | null }>(
      `
      INSERT INTO eve_library (id, data, cover, cover_type) VALUES ($1, $2, $3, $4)
      ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
      RETURNING data
    `,
      [item.id, item, bytes, cover?.type],
    );
    if (mode === "create" && !rows[0].data) throw new ConflictException();
    return rows[0].data;
  }

  async updateProgress(id: string, currentPage: number) {
    const { rows } = await this.pool.query<{ data: LibraryItem }>(
      `
      UPDATE eve_library
      SET data = data || jsonb_build_object(
        'currentPage', LEAST($2::numeric, (data->>'totalPages')::numeric),
        'updatedAt', $3::text
      )
      WHERE id = $1 AND data->>'section' = 'reading' AND data->>'status' = 'active'
        AND data->>'totalPages' IS NOT NULL
      RETURNING data
    `,
      [id, currentPage, new Date().toISOString()],
    );
    if (!rows[0]) throw new ConflictException();
    return rows[0].data;
  }

  async addReadingNote(id: string, note: ReadingNote) {
    const { rows } = await this.pool.query<{ data: LibraryItem }>(
      `
      UPDATE eve_library
      SET data = CASE
        WHEN data->'readingNotes' @> jsonb_build_array(jsonb_build_object('id', $3::text)) THEN data
        ELSE jsonb_set(data, '{readingNotes}',
          COALESCE(data->'readingNotes', '[]'::jsonb) || jsonb_build_array($2::jsonb))
      END
      WHERE id = $1 AND data->>'section' = 'reading'
      RETURNING data
    `,
      [id, note, note.id],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0].data;
  }

  async deleteLibrary(id: string) {
    // Keep the ID so another browser cannot reimport a deleted item.
    await this.pool.query(
      "UPDATE eve_library SET data = NULL, cover = NULL, cover_type = NULL WHERE id = $1",
      [id],
    );
  }

  async readCover(id: string, coverId: string) {
    const { rows } = await this.pool.query<{
      cover: Buffer;
      cover_type: string;
    }>(
      "SELECT cover, cover_type FROM eve_library WHERE id = $1 AND data->>'coverId' = $2 AND cover IS NOT NULL",
      [id, coverId],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0];
  }
}
