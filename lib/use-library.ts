import {
  encodeCover,
  requestData,
  useDashboard,
  writeDashboard,
} from "@/lib/dashboard-store";
import {
  type LibraryItem,
  librarySchema,
  type ReadingNote,
} from "@/lib/library";

export function useLibrary() {
  return useDashboard().library;
}

export async function saveLibraryItem(
  item: LibraryItem,
  editing: boolean,
  coverFile: File | null,
) {
  const cover = coverFile ? await encodeCover(coverFile) : undefined;
  const saved = await writeDashboard(
    "library",
    async () => {
      const path = editing
        ? `/library/${encodeURIComponent(item.id)}`
        : "/library";
      const response = await requestData(path, editing ? "PUT" : "POST", {
        item,
        cover,
      });
      return librarySchema.parse(await response.json());
    },
    item.id,
  );
  if (!saved) throw new Error("Não foi possível salvar.");
  return saved;
}

export async function deleteLibraryItem(id: string) {
  await writeDashboard(
    "library",
    async () => {
      await requestData(`/library/${encodeURIComponent(id)}`, "DELETE");
      return null;
    },
    id,
  );
}

export async function setReadingProgress(id: string, currentPage: number) {
  await writeDashboard(
    "library",
    async () => {
      const response = await requestData(
        `/library/${encodeURIComponent(id)}/progress`,
        "PATCH",
        { currentPage },
      );
      return librarySchema.parse(await response.json());
    },
    id,
  );
}

export async function addReadingNote(id: string, note: ReadingNote) {
  await writeDashboard(
    "library",
    async () => {
      const response = await requestData(
        `/library/${encodeURIComponent(id)}/notes`,
        "POST",
        note,
      );
      return librarySchema.parse(await response.json());
    },
    id,
  );
}
