import {
  BookOpen,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayInEve } from "@/lib/dates";
import {
  type LibraryItem,
  type LibrarySection,
  librarySchema,
  mangaEditionLabel,
  readingKinds,
  sections,
  statuses,
} from "@/lib/library";
import {
  type BookCoverResult,
  CoverSearchRateLimitError,
  getBookPageCount,
  searchBookCovers,
} from "@/lib/library-covers";
import { libraryCoverPath } from "@/lib/persistence-contract";
import {
  deleteLibraryItem,
  saveLibraryItem,
  setReadingProgress,
  useLibrary,
} from "@/lib/use-library";

export function ItemEditor({
  section,
  item,
  onSaved,
  trigger,
  details,
}: {
  section: LibrarySection;
  item?: LibraryItem;
  onSaved?: (item: LibraryItem) => void;
  trigger?: ReactElement;
  details?: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const draftId = useRef("");
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<BookCoverResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");
  const coverRequest = useRef<AbortController | null>(null);
  const editionRequest = useRef<AbortController | null>(null);
  const [loadingPages, setLoadingPages] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(
    item?.coverUrl ?? null,
  );
  const [coverId, setCoverId] = useState<string | null>(item?.coverId ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const [readingKind, setReadingKind] = useState(item?.readingKind ?? "book");
  const [coverLink, setCoverLink] = useState("");
  const [coverLinkError, setCoverLinkError] = useState("");
  const { singular } = sections[section];

  useEffect(() => {
    if (!coverFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  function changeOpen(value: boolean) {
    coverRequest.current?.abort();
    coverRequest.current = null;
    editionRequest.current?.abort();
    editionRequest.current = null;
    setLoadingPages(false);
    setSearching(false);
    setSearchMessage("");
    setOpen(value);
    setError("");
    setRemoving(false);
    setEditing(false);
    if (value) {
      draftId.current = item?.id ?? crypto.randomUUID();
      setCoverUrl(item?.coverUrl ?? null);
      setCoverId(item?.coverId ?? null);
      setCoverFile(null);
      setFailedPreview(null);
      setResults([]);
      setSearch("");
      setReadingKind(item?.readingKind ?? "book");
      setCoverLink("");
      setCoverLinkError("");
    }
  }

  async function searchCover() {
    if (coverRequest.current) return;
    if (!search.trim()) {
      setSearchMessage("Digite um ISBN ou título para buscar.");
      return;
    }

    const request = new AbortController();
    coverRequest.current = request;
    setSearching(true);
    setSearchMessage("");
    setResults([]);
    try {
      const covers = await searchBookCovers(search, request.signal);
      if (request.signal.aborted) return;
      setResults(covers);
      if (!covers.length) {
        setSearchMessage(
          "Nenhuma capa encontrada. Você pode usar um link de imagem ou enviar um arquivo.",
        );
      }
    } catch (error) {
      if (request.signal.aborted) return;
      setSearchMessage(
        error instanceof CoverSearchRateLimitError
          ? "O catálogo atingiu o limite de consultas. Tente mais tarde ou escolha uma imagem do dispositivo."
          : "Não foi possível consultar o catálogo. Tente novamente ou escolha uma imagem do dispositivo.",
      );
    } finally {
      if (coverRequest.current === request) {
        coverRequest.current = null;
        setSearching(false);
      }
    }
  }

  function selectCoverUrl(url: string) {
    setCoverUrl(url);
    setCoverId(null);
    setCoverFile(null);
    setCoverLink("");
    setCoverLinkError("");
    setFailedPreview(null);
    setSearchMessage("");
  }

  function applyCoverLink() {
    const url = URL.parse(coverLink.trim());
    if (url?.protocol !== "https:" || url.username || url.password) {
      setCoverLinkError("Informe o endereço HTTPS direto da imagem.");
      return;
    }
    selectCoverUrl(url.href);
    setResults([]);
  }

  async function chooseResult(result: BookCoverResult, form: HTMLFormElement) {
    editionRequest.current?.abort();
    editionRequest.current = null;
    setLoadingPages(false);

    const setField = (name: string, value: string) => {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement && !field.value.trim()) {
        field.value = value.slice(0, field.maxLength);
      }
    };
    setField("title", result.title);
    setField("author", result.authors.join(", "));
    setField("isbn", result.isbn ?? "");
    selectCoverUrl(result.coverUrl);
    setResults([]);

    const pages = form.elements.namedItem("totalPages");
    if (
      !result.editionKey ||
      !(pages instanceof HTMLInputElement) ||
      pages.value
    )
      return;

    const request = new AbortController();
    editionRequest.current = request;
    setLoadingPages(true);
    try {
      const count = await getBookPageCount(result.editionKey, request.signal);
      if (
        !request.signal.aborted &&
        count &&
        pages.isConnected &&
        !pages.value
      ) {
        pages.value = String(count);
      }
    } catch {
      // The cover and the data already returned by the search remain usable.
    } finally {
      if (editionRequest.current === request) {
        editionRequest.current = null;
        setLoadingPages(false);
      }
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editionRequest.current || saving) return;
    if (coverLink.trim()) {
      setCoverLinkError("Selecione Usar link para aplicar esta capa.");
      return;
    }
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const totalPages = form.get("totalPages")
      ? Number(form.get("totalPages"))
      : null;
    const currentPage = form.get("currentPage")
      ? Number(form.get("currentPage"))
      : null;
    if (
      section === "reading" &&
      totalPages &&
      currentPage &&
      currentPage > totalPages
    ) {
      setError("A página atual não pode ser maior que o total de páginas.");
      return;
    }
    if (section === "reading" && currentPage && !totalPages) {
      setError("Informe o total de páginas para registrar o progresso.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const status = form.get("status") as LibraryItem["status"];
      const result = librarySchema.safeParse({
        id: draftId.current,
        section,
        title: form.get("title"),
        status,
        nextAction:
          section === "study"
            ? (form.get("nextAction") ?? "")
            : (item?.nextAction ?? ""),
        author: section === "reading" ? (form.get("author") ?? "") : "",
        isbn: section === "reading" ? (form.get("isbn") ?? "") : "",
        readingKind: section === "reading" ? readingKind : undefined,
        mangaVolume:
          readingKind === "manga" ? form.get("mangaVolume") : undefined,
        mangaEdition:
          readingKind === "manga" ? form.get("mangaEdition") : undefined,
        totalPages: section === "reading" ? totalPages : null,
        currentPage:
          section === "reading"
            ? status === "done" && totalPages
              ? totalPages
              : currentPage
            : null,
        startedAt:
          section === "reading"
            ? status === "active"
              ? (item?.startedAt ?? todayInEve())
              : (item?.startedAt ?? null)
            : null,
        completedAt:
          section === "reading"
            ? status === "done"
              ? (item?.completedAt ?? todayInEve())
              : null
            : null,
        notes: section === "reading" ? (form.get("notes") ?? "") : "",
        coverUrl,
        coverId,
        updatedAt: new Date().toISOString(),
      });
      if (!result.success) {
        setError(result.error.issues[0].message);
        return;
      }
      const saved = await saveLibraryItem(
        result.data,
        Boolean(item),
        coverFile,
      );
      changeOpen(false);
      onSaved?.(saved);
    } catch {
      setError("Não foi possível salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!item || saving) return;
    setSaving(true);
    setError("");
    try {
      await deleteLibraryItem(item.id);
      changeOpen(false);
    } catch {
      setError("Não foi possível excluir. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  const preview =
    previewUrl ??
    coverUrl ??
    libraryCoverPath({ id: draftId.current, coverId });
  const showingDetails = item && details && !editing;
  const statusField = (
    <div className="grid gap-2">
      <Label htmlFor="item-status">Estado</Label>
      <Select name="status" defaultValue={item?.status ?? "planned"}>
        <SelectTrigger id="item-status" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {Object.entries(statuses).map(([id, label]) => (
            <SelectItem key={id} value={id}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!saving) changeOpen(value);
      }}
    >
      <DialogTrigger asChild>
        {trigger ??
          (item ? (
            <Button variant="outline" aria-label={`Editar ${item.title}`}>
              Editar
            </Button>
          ) : (
            <Button>
              <Plus aria-hidden="true" />
              Adicionar {singular}
            </Button>
          ))}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {showingDetails
              ? [item.title, mangaEditionLabel(item)]
                  .filter(Boolean)
                  .join(" · ")
              : removing
                ? `Excluir ${singular}?`
                : `${item ? "Editar" : "Adicionar"} ${singular}`}
          </DialogTitle>
          <DialogDescription>
            {showingDetails
              ? statuses[item.status]
              : removing
                ? `“${item?.title}” será removido da sua lista.`
                : "Registre os detalhes e escolha uma capa, se quiser."}
          </DialogDescription>
        </DialogHeader>
        {showingDetails ? (
          <>
            {details}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(true)}
              >
                <Pencil aria-hidden="true" />
                Editar
              </Button>
            </DialogFooter>
          </>
        ) : removing ? (
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setRemoving(false)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              className="bg-destructive text-white dark:text-background"
              disabled={saving}
              onClick={remove}
            >
              Excluir
            </Button>
          </DialogFooter>
        ) : (
          <form onSubmit={save} className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="item-title">Título</Label>
              <Input
                id="item-title"
                name="title"
                required
                maxLength={160}
                defaultValue={item?.title}
                autoFocus={editing}
              />
            </div>
            {section === "reading" && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="reading-kind">Tipo de leitura</Label>
                  <Select
                    value={readingKind}
                    onValueChange={(value) =>
                      setReadingKind(value === "manga" ? "manga" : "book")
                    }
                  >
                    <SelectTrigger id="reading-kind" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="book">{readingKinds.book}</SelectItem>
                      <SelectItem value="manga">
                        {readingKinds.manga}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {readingKind === "manga" && (
                  <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                    <div className="grid gap-2">
                      <Label htmlFor="manga-volume">Volume</Label>
                      <Input
                        id="manga-volume"
                        name="mangaVolume"
                        maxLength={24}
                        defaultValue={item?.mangaVolume}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="manga-edition">Edição</Label>
                      <Input
                        id="manga-edition"
                        name="mangaEdition"
                        maxLength={120}
                        defaultValue={item?.mangaEdition}
                      />
                    </div>
                  </div>
                )}
                <div className="grid gap-2">
                  <Label htmlFor="book-author">Autor</Label>
                  <Input
                    id="book-author"
                    name="author"
                    maxLength={160}
                    defaultValue={item?.author}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="book-isbn">ISBN</Label>
                    <Input
                      id="book-isbn"
                      name="isbn"
                      maxLength={20}
                      defaultValue={item?.isbn}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="book-pages">Total de páginas</Label>
                    <Input
                      id="book-pages"
                      name="totalPages"
                      type="number"
                      min="1"
                      defaultValue={item?.totalPages ?? ""}
                    />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="book-current-page">Página atual</Label>
                    <Input
                      id="book-current-page"
                      name="currentPage"
                      type="number"
                      min="0"
                      defaultValue={item?.currentPage ?? ""}
                    />
                  </div>
                  {statusField}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="book-notes">Notas pessoais</Label>
                  <textarea
                    id="book-notes"
                    name="notes"
                    maxLength={2000}
                    defaultValue={item?.notes}
                    rows={3}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <fieldset className="grid gap-3 rounded-lg border p-4">
                  <legend className="px-1 text-sm font-medium">Capa</legend>
                  <div className="flex gap-2">
                    <Input
                      aria-label="Buscar capa por ISBN ou título"
                      value={search}
                      readOnly={searching}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setSearchMessage("");
                        setResults([]);
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          void searchCover();
                        }
                      }}
                      placeholder="ISBN ou título"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={searching}
                      aria-label="Buscar capa"
                      onClick={searchCover}
                    >
                      {searching ? (
                        "Buscando…"
                      ) : (
                        <>
                          <Search aria-hidden="true" />
                          Buscar
                        </>
                      )}
                    </Button>
                  </div>
                  <p
                    role="status"
                    className="text-sm text-muted-foreground empty:hidden"
                  >
                    {searchMessage}
                  </p>
                  <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-accent-foreground hover:underline">
                    <Upload size={16} aria-hidden="true" />
                    Escolher imagem do dispositivo
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/*"
                      aria-label="Escolher capa do dispositivo"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        if (!file) return;
                        setCoverFile(file);
                        setCoverUrl(null);
                        setCoverId(crypto.randomUUID());
                        setCoverLink("");
                        setCoverLinkError("");
                        setSearchMessage("");
                        setError("");
                      }}
                    />
                  </label>
                  <div className="grid gap-2">
                    <Label htmlFor="cover-link">Link da imagem da capa</Label>
                    <div className="flex gap-2">
                      <Input
                        id="cover-link"
                        inputMode="url"
                        placeholder="https://…"
                        value={coverLink}
                        onChange={(event) => {
                          setCoverLink(event.target.value);
                          setCoverLinkError("");
                        }}
                        onKeyDown={(event) => {
                          if (
                            event.key === "Enter" &&
                            !event.nativeEvent.isComposing
                          ) {
                            event.preventDefault();
                            applyCoverLink();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!coverLink.trim()}
                        onClick={applyCoverLink}
                      >
                        Usar link
                      </Button>
                    </div>
                    {coverLinkError && (
                      <p role="alert" className="text-sm text-destructive">
                        {coverLinkError}
                      </p>
                    )}
                  </div>
                  {preview && (
                    <div className="flex items-center gap-3">
                      <img
                        src={preview}
                        alt="Prévia da capa"
                        referrerPolicy="no-referrer"
                        className="h-28 w-20 rounded border object-cover"
                        onError={() => setFailedPreview(preview)}
                      />
                      {failedPreview === preview && (
                        <p role="alert" className="text-sm text-destructive">
                          Não foi possível carregar a capa. Tente outro link ou
                          envie um arquivo.
                        </p>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remover capa"
                        onClick={() => {
                          setCoverUrl(null);
                          setCoverId(null);
                          setCoverFile(null);
                        }}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                  {results.length > 0 && (
                    <ul
                      aria-label="Capas encontradas"
                      className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4"
                    >
                      {results.map((result) => (
                        <li key={result.id}>
                          <button
                            type="button"
                            onClick={(event) => {
                              const form = event.currentTarget.form;
                              if (form) chooseResult(result, form);
                            }}
                            className="flex h-full w-full flex-col items-center gap-2 rounded-md border p-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <img
                              src={result.coverUrl}
                              alt={`Capa de ${result.title}`}
                              className="h-28 w-20 rounded object-cover"
                            />
                            <span className="line-clamp-2 w-full text-xs">
                              {result.title}
                              {result.authors[0]
                                ? ` · ${result.authors[0]}`
                                : ""}
                            </span>
                            {(result.publisher ||
                              result.language ||
                              result.isbn) && (
                              <span className="w-full break-words text-xs text-muted-foreground">
                                {[
                                  result.publisher,
                                  result.language,
                                  result.isbn,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </fieldset>
              </>
            )}
            {section === "study" && (
              <>
                {statusField}
                <div className="grid gap-2">
                  <Label htmlFor="item-next">Próxima ação</Label>
                  <Input
                    id="item-next"
                    name="nextAction"
                    maxLength={240}
                    defaultValue={item?.nextAction}
                  />
                </div>
              </>
            )}
            <DialogFooter>
              {item && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive sm:mr-auto"
                  disabled={saving}
                  onClick={() => setRemoving(true)}
                >
                  Excluir
                </Button>
              )}
              <Button type="submit" disabled={loadingPages || saving}>
                {loadingPages ? "Buscando páginas…" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function Cover({
  item,
  className = "size-[4.5rem]",
}: {
  item: LibraryItem;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = item.coverUrl ?? libraryCoverPath(item);
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground ${className}`}
    >
      {src && src !== failedSrc ? (
        <img
          src={src}
          alt={`Capa de ${item.title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <BookOpen className="size-7" aria-hidden="true" />
      )}
    </span>
  );
}

export function ReadingProgress({ item }: { item: LibraryItem }) {
  const [page, setPage] = useState(item.currentPage ?? 0);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => setPage(item.currentPage ?? 0), [item.currentPage]);
  const totalPages = item.totalPages;
  if (item.status !== "active" || !totalPages) return null;
  const pageLimit = totalPages ?? 0;
  const percent = Math.min(
    100,
    Math.round(((item.currentPage ?? 0) / totalPages) * 100),
  );
  async function savePage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      const currentPage = Math.min(pageLimit, Math.max(0, page));
      await setReadingProgress(item.id, currentPage);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mt-3 min-w-0">
      <div className="mb-1 flex justify-between text-xs text-muted-foreground">
        <span>
          Página {item.currentPage ?? 0} de {item.totalPages}
        </span>
        <span>{percent}%</span>
      </div>
      <progress
        aria-label={`Progresso de ${item.title}`}
        value={percent}
        max="100"
        className="h-2 w-full accent-primary"
      />
      <form
        onSubmit={savePage}
        className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
      >
        <Label className="col-span-2 text-xs" htmlFor={`page-${item.id}`}>
          Atualizar página
        </Label>
        <Input
          id={`page-${item.id}`}
          type="number"
          min="0"
          max={pageLimit}
          value={page}
          onChange={(event) => setPage(Number(event.target.value))}
          className="h-8"
        />
        <Button
          type="submit"
          variant="outline"
          disabled={saving}
          className="h-8 px-2 text-xs"
        >
          Salvar
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          Não foi possível salvar o progresso. Tente novamente.
        </p>
      )}
    </div>
  );
}

export function LibraryView({
  section,
  selectedId,
  children,
}: {
  section: LibrarySection;
  selectedId?: string;
  children?: ReactNode;
}) {
  const [filter, setFilter] = useState<"all" | LibraryItem["status"]>("all");
  const { title, subtitle, singular } = sections[section];
  const items = useLibrary()
    .filter((item) => item.section === section)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const visible = items.filter(
    (item) => filter === "all" || item.status === filter,
  );
  const highlightedId = visible.find((item) => item.id === selectedId)?.id;
  const Icon = section === "study" ? GraduationCap : BookOpen;

  useEffect(() => {
    if (highlightedId)
      document.getElementById(`item-${highlightedId}`)?.focus();
  }, [highlightedId]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {children
              ? "Organize cadernos e acompanhe seus materiais de estudo."
              : subtitle}
          </p>
        </div>
        <ItemEditor section={section} />
      </header>
      {children}
      {children && (
        <h2 className="text-lg font-semibold tracking-tight">
          Materiais de estudo
        </h2>
      )}
      {items.length ? (
        <fieldset
          aria-label="Filtrar por estado"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ["all", `Todos (${items.length})`],
              ...Object.entries(statuses).map(([id, label]) => [
                id,
                `${label} (${items.filter((item) => item.status === id).length})`,
              ]),
            ] as [typeof filter, string][]
          ).map(([id, label]) => (
            <Button
              key={id}
              variant="outline"
              aria-pressed={filter === id}
              className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => setFilter(id)}
            >
              {label}
            </Button>
          ))}
        </fieldset>
      ) : null}
      {visible.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {visible.map((item) => (
            <li
              key={item.id}
              id={`item-${item.id}`}
              tabIndex={-1}
              data-selected={item.id === highlightedId}
              className="flex scroll-mt-5 items-start justify-between gap-4 p-4 data-[selected=true]:bg-accent sm:p-5"
            >
              <div className="flex min-w-0 gap-4">
                <Cover item={item} className="size-[4.5rem] rounded-md" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-accent-foreground">
                    {statuses[item.status]}
                  </p>
                  <h2 className="mt-1 break-words font-semibold">
                    {item.title}
                  </h2>
                  {item.author && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {item.author}
                    </p>
                  )}
                  {section === "study" && item.nextAction && (
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                      Próxima ação: {item.nextAction}
                    </p>
                  )}
                </div>
              </div>
              <ItemEditor section={section} item={item} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="rounded-xl border bg-card px-6 py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon aria-hidden="true" />
            </EmptyMedia>
            <h2 className="font-semibold">
              {items.length
                ? "Nenhum item neste estado"
                : `Nenhum ${singular} cadastrado`}
            </h2>
            <p className="text-sm text-muted-foreground">
              {items.length
                ? "Escolha outro estado para consultar sua lista."
                : `Adicione um ${singular} para começar sua lista.`}
            </p>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
