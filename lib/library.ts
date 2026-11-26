import { z } from "zod";

export const statuses = {
  planned: "Na fila",
  active: "Em andamento",
  done: "Concluído",
} as const;

export const librarySchema = z.object({
  id: z.string(),
  section: z.enum(["study", "reading"]),
  title: z.string().trim().min(1, "Informe um título.").max(160),
  status: z.enum(["planned", "active", "done"]),
  nextAction: z.string().trim().max(240),
  author: z.string().trim().max(160).default(""),
  isbn: z.string().trim().max(20).default(""),
  totalPages: z.number().int().min(1).nullable().default(null),
  currentPage: z.number().int().min(0).nullable().default(null),
  startedAt: z.string().nullable().default(null),
  completedAt: z.string().nullable().default(null),
  notes: z.string().trim().max(2000).default(""),
  coverUrl: z.string().url().nullable().default(null),
  coverId: z.string().nullable().default(null),
  updatedAt: z.string(),
});

export type LibraryItem = z.infer<typeof librarySchema>;
export type LibrarySection = LibraryItem["section"];

export const sections = {
  study: { title: "Estudos", singular: "material", href: "/estudos", subtitle: "Organize os materiais que quer estudar e acompanhe seu progresso." },
  reading: { title: "Leitura", singular: "livro", href: "/leitura", subtitle: "Cuide da sua fila de leitura e retome de onde parou." },
} as const;
