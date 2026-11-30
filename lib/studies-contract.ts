import { z } from "zod";

export const vaultPathSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine((path) =>
    path
      .split("/")
      .every(
        (part) =>
          part.length > 0 &&
          !part.startsWith(".") &&
          !part.includes("\\") &&
          !Array.from(part).some((character) => character.charCodeAt(0) < 32),
      ),
  );
export const notePathSchema = vaultPathSchema.refine((path) =>
  /\.md$/i.test(path),
);
export const noteContentSchema = z.string().max(1_000_000);
export const noteRevisionSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const notebookWriteSchema = z.object({
  title: z.string().trim().min(1).max(120),
  objective: z.string().trim().max(600),
  nextAction: z.string().trim().max(280),
  notes: z.array(notePathSchema).max(1000),
  materialIds: z.array(z.string().min(1).max(128)).max(500),
  links: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        url: z.url({ protocol: /^https?$/ }).max(2048),
      }),
    )
    .max(200)
    .refine(
      (links) => new Set(links.map(({ url }) => url)).size === links.length,
    ),
});

export type NotebookWrite = z.infer<typeof notebookWriteSchema>;
export type Notebook = NotebookWrite & {
  id: string;
  version: number;
  openedAt: string | null;
};
export type VaultIndex = {
  name: string;
  notes: string[];
  folders: string[];
  images: string[];
};
export type VaultNote = { path: string; content: string; revision: string };
