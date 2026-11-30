import { z } from "zod";

export type BookCoverResult = {
  id: string;
  title: string;
  authors: string[];
  isbn?: string;
  editionKey?: string;
  publisher?: string;
  language?: string;
  coverUrl: string;
};

const coverIdSchema = z.number().int().positive();
const editionSchema = z.object({
  key: z.string(),
  title: z.string(),
  cover_i: coverIdSchema.optional(),
  isbn: z.array(z.string()).optional(),
  publisher: z.array(z.string()).optional(),
  language: z.array(z.string()).optional(),
});
const catalogSchema = z.object({
  docs: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      author_name: z.array(z.string()).default([]),
      cover_i: coverIdSchema.optional(),
      editions: z.object({ docs: z.array(editionSchema) }).optional(),
    }),
  ),
});

export class CoverSearchRateLimitError extends Error {}

const languageNames = new Intl.DisplayNames("pt-BR", { type: "language" });

export async function searchBookCovers(
  query: string,
  signal?: AbortSignal,
): Promise<BookCoverResult[]> {
  const normalized = query.trim();
  if (!normalized) return [];
  const isbn = normalized.replace(/[\s-]/g, "").toUpperCase();
  const byIsbn = /^(?:\d{9}[\dX]|\d{13})$/.test(isbn);
  const title = normalized.replace(
    /\b(?:twenty|twentieth|20)\s+century\b/i,
    "20th Century",
  );
  const params = new URLSearchParams({
    [byIsbn ? "q" : "title"]: byIsbn ? `isbn:${isbn}` : title,
    fields:
      "key,title,author_name,cover_i,editions,editions.key,editions.title,editions.cover_i,editions.isbn,editions.publisher,editions.language",
    lang: "pt",
    limit: "8",
  });
  const timeout = AbortSignal.timeout(10000);
  const response = await fetch(
    `https://openlibrary.org/search.json?${params}`,
    {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    },
  );
  if (response.status === 429) {
    throw new CoverSearchRateLimitError();
  }
  if (!response.ok) throw new Error("Não foi possível consultar o catálogo.");
  const { docs } = catalogSchema.parse(await response.json());

  return docs.flatMap((book) => {
    const edition = book.editions?.docs.find(
      (candidate) =>
        candidate.cover_i && (!byIsbn || candidate.isbn?.includes(isbn)),
    );
    const coverId = edition?.cover_i ?? (byIsbn ? undefined : book.cover_i);
    if (!coverId) return [];
    return [
      {
        id: edition?.key ?? book.key,
        title: edition?.title ?? book.title,
        authors: book.author_name,
        isbn: byIsbn
          ? isbn
          : (edition?.isbn?.find((value) => /^\d{13}$/.test(value)) ??
            edition?.isbn?.[0]),
        editionKey: edition?.key,
        publisher: edition?.publisher?.[0],
        language: edition?.language
          ?.map((code) =>
            /^[a-z]{2,3}$/i.test(code) ? languageNames.of(code) : code,
          )
          .filter(Boolean)
          .join(", "),
        coverUrl: `https://covers.openlibrary.org/b/id/${coverId}-M.jpg?default=false`,
      },
    ];
  });
}

export async function getBookPageCount(
  editionKey: string,
  signal: AbortSignal,
) {
  if (!/^\/books\/OL\d+M$/.test(editionKey)) return;
  const response = await fetch(`https://openlibrary.org${editionKey}.json`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!response.ok) return;
  const result = z
    .object({ number_of_pages: z.number().int().positive() })
    .safeParse(await response.json());
  return result.success ? result.data.number_of_pages : undefined;
}

const DATABASE = "eve-library-covers";
const STORE = "covers";
let databasePromise: Promise<IDBDatabase> | undefined;

function openCoverDatabase() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

export async function getLibraryCover(id: string) {
  const database = await openCoverDatabase();
  return new Promise<Blob | undefined>((resolve, reject) => {
    const request = database
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteLibraryCover(id: string) {
  const database = await openCoverDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}
