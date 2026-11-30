import { BookOpen, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { Cover, ItemEditor, ReadingProgress } from "@/components/library-view";
import { ReadingNotes } from "@/components/reading-notes";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, parseDate } from "@/lib/dates";
import { type LibraryItem, mangaEditionLabel } from "@/lib/library";
import { useLibrary } from "@/lib/use-library";

const shelfFilters = [
  { id: "done", label: "Concluídos" },
  { id: "active", label: "Em andamento" },
  { id: "planned", label: "Na fila" },
  { id: "all", label: "Todos" },
] as const;
type ShelfFilter = (typeof shelfFilters)[number]["id"];

function completionYear(book: LibraryItem) {
  return book.completedAt && parseDate(book.completedAt)
    ? book.completedAt.slice(0, 4)
    : "undated";
}

export function ReadingShelf({ selectedId }: { selectedId?: string }) {
  const books = useLibrary().filter((item) => item.section === "reading");
  const [chosenFilter, setFilter] = useState<ShelfFilter>();
  const selectedBook = books.find((book) => book.id === selectedId);
  const firstOccupiedShelf = shelfFilters.find(({ id }) =>
    books.some((book) => book.status === id),
  );
  const filter =
    chosenFilter ?? selectedBook?.status ?? firstOccupiedShelf?.id ?? "done";
  const [year, setYear] = useState("all");
  const [newestFirst, setNewestFirst] = useState(true);
  const finishedBooks = books.filter((book) => book.status === "done");
  const yearOptions = Array.from(new Set(finishedBooks.map(completionYear)));
  const years = yearOptions
    .filter((value) => value !== "undated")
    .sort()
    .reverse();
  const selectedYear = yearOptions.includes(year) ? year : "all";
  const visible = books.filter((book) => {
    if (filter !== "all" && book.status !== filter) return false;
    return (
      filter !== "done" ||
      selectedYear === "all" ||
      completionYear(book) === selectedYear
    );
  });
  // The library appends new entries and updates existing entries in place.
  if (newestFirst) visible.reverse();
  const highlightedId = visible.find((book) => book.id === selectedId)?.id;

  useEffect(() => {
    if (highlightedId)
      document.getElementById(`item-${highlightedId}`)?.focus();
  }, [highlightedId]);

  function showSavedBook(book: LibraryItem) {
    if (filter !== "all" && filter !== book.status) setFilter(book.status);
    if (
      book.status === "done" &&
      selectedYear !== "all" &&
      selectedYear !== completionYear(book)
    )
      setYear("all");
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">Leitura</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Explore sua estante e retome as leituras em andamento.
          </p>
        </div>
        <ItemEditor section="reading" onSaved={showSavedBook} />
      </header>

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b pb-4">
        <fieldset
          aria-label="Filtrar por estado"
          className="flex flex-wrap gap-2"
        >
          {shelfFilters.map(({ id, label }) => (
            <Button
              key={id}
              variant="ghost"
              aria-pressed={filter === id}
              className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => setFilter(id)}
            >
              {label}
            </Button>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-3">
          {filter === "done" && (
            <div className="space-y-1.5">
              <Label htmlFor="reading-year">Ano de conclusão</Label>
              <Select
                value={selectedYear}
                onValueChange={setYear}
                disabled={!finishedBooks.length}
              >
                <SelectTrigger id="reading-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="all">Todos os anos</SelectItem>
                  {years.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                  {yearOptions.includes("undated") && (
                    <SelectItem value="undated">Sem data</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="reading-order">Ordem de cadastro</Label>
            <Select
              value={newestFirst ? "newest" : "oldest"}
              onValueChange={(value) => setNewestFirst(value === "newest")}
              disabled={!books.length}
            >
              <SelectTrigger id="reading-order">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="newest">Mais recentes primeiro</SelectItem>
                <SelectItem value="oldest">Mais antigos primeiro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {visible.length ? (
        <ul
          aria-label="Estante de leituras"
          className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
        >
          {visible.map((book) => (
            <li
              key={book.id}
              id={`item-${book.id}`}
              tabIndex={-1}
              data-selected={book.id === highlightedId}
              className="group/reading-item mx-auto w-full min-w-0 max-w-32 scroll-mt-5 focus-visible:outline-none data-[selected=true]:text-accent-foreground"
            >
              <ItemEditor
                section="reading"
                item={book}
                onSaved={showSavedBook}
                details={<BookDetails book={book} />}
                trigger={
                  <button
                    type="button"
                    aria-label={`Ver detalhes de ${[book.title, mangaEditionLabel(book)].filter(Boolean).join(" · ")}`}
                    className="group relative block w-full cursor-pointer rounded-sm group-focus-visible/reading-item:outline-2 group-focus-visible/reading-item:outline-offset-3 group-focus-visible/reading-item:outline-ring"
                  >
                    <Cover
                      item={book}
                      className="aspect-[2/3] w-full rounded-sm has-[img]:bg-transparent"
                    />
                    <span
                      aria-hidden="true"
                      data-slot="book-edit-icon"
                      className="pointer-events-none absolute inset-0 m-auto grid size-8 place-items-center rounded-md bg-accent text-accent-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                    >
                      <Pencil className="size-4" />
                    </span>
                  </button>
                }
              />
              <h2 className="break-words pt-3 text-sm font-semibold leading-snug">
                {book.title}
              </h2>
              {book.readingKind === "manga" && (
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  {mangaEditionLabel(book)}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="rounded-xl border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen aria-hidden="true" />
            </EmptyMedia>
            <h2 className="font-semibold">
              {filter === "done"
                ? "Nenhuma leitura concluída"
                : "Nenhuma leitura nesta estante"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {filter === "done"
                ? "Marque uma leitura como concluída para vê-la aqui."
                : "Adicione uma leitura ou escolha outro estado."}
            </p>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}

function BookDetails({ book }: { book: LibraryItem }) {
  const started = book.startedAt ? parseDate(book.startedAt) : null;
  const completed = book.completedAt ? parseDate(book.completedAt) : null;
  const fields = (
    [
      ["Autor", book.author],
      ["Volume", book.readingKind === "manga" && book.mangaVolume],
      ["Edição", book.readingKind === "manga" && book.mangaEdition],
      ["ISBN", book.isbn],
      ["Início", started && formatDate(started, { dateStyle: "medium" })],
      [
        "Conclusão",
        book.status === "done" &&
          (completed
            ? formatDate(completed, { dateStyle: "medium" })
            : "Sem data"),
      ],
      ["Total de páginas", book.status !== "active" && book.totalPages],
    ] as const
  ).filter(([, value]) => Boolean(value));

  return (
    <div className="min-w-0 space-y-4">
      {fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm">
          {fields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {book.status === "active" && <ReadingProgress item={book} />}
      {book.notes && (
        <div>
          <h3 className="text-sm font-medium">Notas pessoais</h3>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {book.notes}
          </p>
        </div>
      )}
      <ReadingNotes book={book} />
    </div>
  );
}
