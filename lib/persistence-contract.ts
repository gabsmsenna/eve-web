import { z } from "zod";
import { habitDate, habitSchema } from "./habits";
import { librarySchema } from "./library";

export const dashboardSchema = z.object({
  habits: habitSchema.array(),
  library: librarySchema.array(),
});

export const maxCoverBytes = 8 * 1024 * 1024;

export const libraryWriteSchema = z.object({
  item: librarySchema.omit({ readingNotes: true }),
  cover: z
    .object({
      type: z.string().regex(/^image\/[a-z0-9.+-]+$/i),
      base64: z.base64().max(Math.ceil(maxCoverBytes / 3) * 4),
    })
    .optional(),
});

export const completionSchema = z.object({
  day: habitDate,
  completed: z.boolean(),
});
export const progressSchema = z.object({
  currentPage: z.number().int().min(0),
});

export type Dashboard = z.infer<typeof dashboardSchema>;
export type LibraryWrite = z.infer<typeof libraryWriteSchema>;

export function libraryCoverPath(item: { id: string; coverId: string | null }) {
  return item.coverId
    ? `/api/data/library/${encodeURIComponent(item.id)}/cover/${encodeURIComponent(item.coverId)}`
    : null;
}
