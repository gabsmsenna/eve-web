import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, GraduationCap, Plus, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate, parseDate, todayInEve } from "@/lib/dates";
import { CoverSearchRateLimitError, deleteLibraryCover, getBookPageCount, getLibraryCover, saveLibraryCover, searchBookCovers, type BookCoverResult } from "@/lib/library-covers";
import { sections, statuses, librarySchema, type LibraryItem, type LibrarySection } from "@/lib/library";
import { updateLibrary, useLibrary } from "@/lib/use-library";

function ItemEditor({ section, item }: { section: LibrarySection; item?: LibraryItem }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<BookCoverResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");
  const coverRequest = useRef<AbortController | null>(null);
  const editionRequest = useRef<AbortController | null>(null);
  const [loadingPages, setLoadingPages] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(item?.coverUrl ?? null);
  const [coverId, setCoverId] = useState<string | null>(item?.coverId ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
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
    if (value) {
      setCoverUrl(item?.coverUrl ?? null);
      setCoverId(item?.coverId ?? null);
      setCoverFile(null);
      setResults([]);
      setSearch("");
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
        setSearchMessage("Nenhuma capa encontrada. Você pode escolher uma imagem do dispositivo.");
      }
    } catch (error) {
      if (request.signal.aborted) return;
      setSearchMessage(error instanceof CoverSearchRateLimitError
        ? "O catálogo atingiu o limite de consultas. Tente mais tarde ou escolha uma imagem do dispositivo."
        : "Não foi possível consultar o catálogo. Tente novamente ou escolha uma imagem do dispositivo.");
    } finally {
      if (coverRequest.current === request) {
        coverRequest.current = null;
        setSearching(false);
      }
    }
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
    setCoverUrl(result.coverUrl);
    setCoverId(null);
    setCoverFile(null);
    setResults([]);

    const pages = form.elements.namedItem("totalPages");
    if (!result.editionKey || !(pages instanceof HTMLInputElement) || pages.value) return;

    const request = new AbortController();
    editionRequest.current = request;
    setLoadingPages(true);
    try {
      const count = await getBookPageCount(result.editionKey, request.signal);
      if (!request.signal.aborted && count && pages.isConnected && !pages.value) {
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
    if (editionRequest.current) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const totalPages = form.get("totalPages") ? Number(form.get("totalPages")) : null;
    const currentPage = form.get("currentPage") ? Number(form.get("currentPage")) : null;
    if (section === "reading" && totalPages && currentPage && currentPage > totalPages) {
      setError("A página atual não pode ser maior que o total de páginas.");
      return;
    }
    if (section === "reading" && currentPage && !totalPages) {
      setError("Informe o total de páginas para registrar o progresso.");
      return;
    }
    try {
      let nextCoverId = coverId;
      if (coverFile) nextCoverId = await saveLibraryCover(coverFile);
      const status = form.get("status") as LibraryItem["status"];
      const result = librarySchema.safeParse({
        id: item?.id ?? window.crypto.randomUUID(),
        section,
        title: form.get("title"),
        status,
        nextAction: form.get("nextAction") ?? "",
        author: section === "reading" ? form.get("author") ?? "" : "",
        isbn: section === "reading" ? form.get("isbn") ?? "" : "",
        totalPages: section === "reading" ? totalPages : null,
        currentPage: section === "reading" ? (status === "done" && totalPages ? totalPages : currentPage) : null,
        startedAt: section === "reading"
          ? (status === "active" ? item?.startedAt ?? todayInEve() : item?.startedAt ?? null)
          : null,
        completedAt: section === "reading"
          ? (status === "done" ? item?.completedAt ?? todayInEve() : null)
          : null,
        notes: section === "reading" ? form.get("notes") ?? "" : "",
        coverUrl,
        coverId: nextCoverId,
        updatedAt: new Date().toISOString(),
      });
      if (!result.success) {
        if (coverFile && nextCoverId) void deleteLibraryCover(nextCoverId).catch(() => undefined);
        setError(result.error.issues[0].message);
        return;
      }
      updateLibrary(items => item
        ? items.map(existing => existing.id === item.id ? result.data : existing)
        : [...items, result.data]);
      if (item?.coverId && item.coverId !== nextCoverId) void deleteLibraryCover(item.coverId).catch(() => undefined);
      changeOpen(false);
    } catch {
      setError("Não foi possível salvar. Confira o armazenamento do navegador e tente novamente.");
    }
  }

  async function remove() {
    try {
      updateLibrary(items => items.filter(existing => existing.id !== item?.id));
      if (item?.coverId) void deleteLibraryCover(item.coverId).catch(() => undefined);
      changeOpen(false);
    } catch {
      setError("Não foi possível excluir. Tente novamente.");
    }
  }

  const preview = previewUrl ?? coverUrl;
  const statusField = <div className="grid gap-2"><Label htmlFor="item-status">Estado</Label><Select name="status" defaultValue={item?.status ?? "planned"}><SelectTrigger id="item-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent position="popper">{Object.entries(statuses).map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent></Select></div>;

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        {item
          ? <Button variant="outline" aria-label={`Editar ${item.title}`}>Editar</Button>
          : <Button><Plus aria-hidden="true" />Adicionar {singular}</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{removing ? `Excluir ${singular}?` : `${item ? "Editar" : "Adicionar"} ${singular}`}</DialogTitle>
          <DialogDescription>{removing ? `“${item?.title}” será removido da sua lista.` : "Registre os detalhes e escolha uma capa, se quiser."}</DialogDescription>
        </DialogHeader>
        {removing ? (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(false)}>Voltar</Button>
            <Button type="button" className="bg-destructive text-white dark:text-background" onClick={remove}>Excluir</Button>
          </DialogFooter>
        ) : (
          <form onSubmit={save} className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="item-title">Título</Label>
              <Input id="item-title" name="title" required maxLength={160} defaultValue={item?.title} />
            </div>
            {section === "reading" && <>
              <div className="grid gap-2">
                <Label htmlFor="book-author">Autor</Label>
                <Input id="book-author" name="author" maxLength={160} defaultValue={item?.author} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="book-isbn">ISBN</Label><Input id="book-isbn" name="isbn" maxLength={20} defaultValue={item?.isbn} /></div>
                <div className="grid gap-2"><Label htmlFor="book-pages">Total de páginas</Label><Input id="book-pages" name="totalPages" type="number" min="1" defaultValue={item?.totalPages ?? ""} /></div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="book-current-page">Página atual</Label><Input id="book-current-page" name="currentPage" type="number" min="0" defaultValue={item?.currentPage ?? ""} /></div>
                {statusField}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="book-notes">Notas pessoais</Label>
                <textarea id="book-notes" name="notes" maxLength={2000} defaultValue={item?.notes} rows={3} className="rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div className="grid gap-2"><Label htmlFor="item-next">Próxima ação</Label><Input id="item-next" name="nextAction" maxLength={240} defaultValue={item?.nextAction} /></div>
              <fieldset className="grid gap-3 rounded-lg border p-4">
                <legend className="px-1 text-sm font-medium">Capa do livro</legend>
                <div className="flex gap-2">
                  <Input
                    aria-label="Buscar capa por ISBN ou título"
                    value={search}
                    readOnly={searching}
                    onChange={event => { setSearch(event.target.value); setSearchMessage(""); setResults([]); }}
                    onKeyDown={event => {
                      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        void searchCover();
                      }
                    }}
                    placeholder="ISBN ou título do livro"
                  />
                  <Button type="button" variant="outline" disabled={searching} aria-label="Buscar capa" onClick={searchCover}>{searching ? "Buscando…" : <><Search aria-hidden="true" />Buscar</>}</Button>
                </div>
                <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-accent-foreground hover:underline">
                  <Upload size={16} aria-hidden="true" />Escolher imagem do dispositivo
                  <input className="sr-only" type="file" accept="image/*" aria-label="Escolher capa do dispositivo" onChange={event => {
                    const file = event.target.files?.[0] ?? null;
                    if (!file) return;
                    setCoverFile(file);
                    setCoverUrl(null);
                    setCoverId(null);
                    setError("");
                  }} />
                </label>
                {preview && <div className="flex items-center gap-3"><img src={preview} alt="Prévia da capa" className="h-28 w-20 rounded border object-cover" /><Button type="button" variant="ghost" size="icon" aria-label="Remover capa" onClick={() => { setCoverUrl(null); setCoverId(null); setCoverFile(null); }}><X aria-hidden="true" /></Button></div>}
                {results.length > 0 && <ul aria-label="Capas encontradas" className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">{results.map(result => <li key={result.id}><button type="button" onClick={event => chooseResult(result, event.currentTarget.form!)} className="flex h-full w-full flex-col items-center gap-2 rounded-md border p-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><img src={result.coverUrl} alt={`Capa de ${result.title}`} className="h-28 w-20 rounded object-cover" /><span className="line-clamp-2 w-full text-xs">{result.title}{result.authors[0] ? ` · ${result.authors[0]}` : ""}</span></button></li>)}</ul>}
                <p role="status" className="text-sm text-muted-foreground empty:hidden">{searchMessage}</p>
              </fieldset>
            </>}
            {section === "study" && <>
              {statusField}
              <div className="grid gap-2"><Label htmlFor="item-next">Próxima ação</Label><Input id="item-next" name="nextAction" maxLength={240} defaultValue={item?.nextAction} /></div>
            </>}
            <DialogFooter>
              {item && <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" onClick={() => setRemoving(true)}>Excluir</Button>}
              <Button type="submit" disabled={loadingPages}>{loadingPages ? "Buscando páginas…" : "Salvar"}</Button>
            </DialogFooter>
          </form>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

function Cover({ item }: { item: LibraryItem }) {
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!item.coverId) {
      setLocalUrl(null);
      return;
    }
    let objectUrl: string | undefined;
    let active = true;
    getLibraryCover(item.coverId).then(blob => {
      if (blob && active) {
        objectUrl = URL.createObjectURL(blob);
        setLocalUrl(objectUrl);
      }
    }).catch(() => setLocalUrl(null));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.coverId]);

  const src = item.coverUrl ?? localUrl;
  return <div className="flex size-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-accent-foreground">{src ? <img src={src} alt={`Capa de ${item.title}`} className="size-full object-cover" /> : <BookOpen aria-hidden="true" />}</div>;
}

function ReadingProgress({ item }: { item: LibraryItem }) {
  const [page, setPage] = useState(item.currentPage ?? 0);
  useEffect(() => setPage(item.currentPage ?? 0), [item.currentPage]);
  if (item.status !== "active" || !item.totalPages) return null;
  const percent = Math.min(100, Math.round(((item.currentPage ?? 0) / item.totalPages) * 100));
  function savePage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentPage = Math.min(item.totalPages!, Math.max(0, page));
    updateLibrary(items => items.map(existing => existing.id === item.id ? { ...existing, currentPage, updatedAt: new Date().toISOString() } : existing));
  }
  return <div className="mt-3 max-w-sm">
    <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Página {item.currentPage ?? 0} de {item.totalPages}</span><span>{percent}%</span></div>
    <progress aria-label={`Progresso de ${item.title}`} value={percent} max="100" className="h-2 w-full accent-primary" />
    <form onSubmit={savePage} className="mt-2 flex items-center gap-2"><Label className="text-xs" htmlFor={`page-${item.id}`}>Atualizar página</Label><Input id={`page-${item.id}`} type="number" min="0" max={item.totalPages} value={page} onChange={event => setPage(Number(event.target.value))} className="h-8 w-20" /><Button type="submit" variant="outline" className="h-8 px-2 text-xs">Salvar</Button></form>
  </div>;
}

export function LibraryView({ section, selectedId }: { section: LibrarySection; selectedId?: string }) {
  const [filter, setFilter] = useState<"all" | LibraryItem["status"]>("all");
  const { title, subtitle, singular } = sections[section];
  const items = useLibrary().filter(item => item.section === section).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const visible = items.filter(item => filter === "all" || item.status === filter);
  const highlightedId = visible.find(item => item.id === selectedId)?.id;
  const Icon = section === "study" ? GraduationCap : BookOpen;

  useEffect(() => {
    if (highlightedId) document.getElementById(`item-${highlightedId}`)?.focus();
  }, [highlightedId]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[2rem] font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{subtitle}</p></div>
        <ItemEditor section={section} />
      </header>
      {items.length ? <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {([ ["all", `Todos (${items.length})`], ...Object.entries(statuses).map(([id, label]) => [id, `${label} (${items.filter(item => item.status === id).length})`]) ] as [typeof filter, string][]).map(([id, label]) => <Button key={id} variant="outline" aria-pressed={filter === id} className="aria-pressed:bg-accent aria-pressed:text-accent-foreground" onClick={() => setFilter(id)}>{label}</Button>)}
      </div> : null}
      {visible.length ? <ul className="divide-y rounded-xl border bg-card">
        {visible.map(item => <li key={item.id} id={`item-${item.id}`} tabIndex={-1} data-selected={item.id === highlightedId} className="flex scroll-mt-5 items-start justify-between gap-4 p-4 data-[selected=true]:bg-accent sm:p-5">
          <div className="flex min-w-0 gap-4"><Cover item={item} /><div className="min-w-0">
            <p className="text-xs font-medium text-accent-foreground">{statuses[item.status]}</p>
            <h2 className="mt-1 break-words font-semibold">{item.title}</h2>
            {item.author && <p className="mt-0.5 text-sm text-muted-foreground">{item.author}</p>}
            {section === "reading" && item.status === "active" && item.startedAt && <p className="mt-1 text-xs text-muted-foreground">Iniciado em {formatDate(parseDate(item.startedAt)!, { dateStyle: "medium" })}</p>}
            {section === "reading" && item.status === "done" && item.completedAt && <p className="mt-1 text-xs text-muted-foreground">Concluído em {formatDate(parseDate(item.completedAt)!, { dateStyle: "medium" })}</p>}
            {section === "reading" && item.notes && <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{item.notes}</p>}
            {item.nextAction && <p className="mt-1 break-words text-sm text-muted-foreground">Próxima ação: {item.nextAction}</p>}
            {section === "reading" && <ReadingProgress item={item} />}
          </div></div>
          <ItemEditor section={section} item={item} />
        </li>)}
      </ul> : <Empty className="rounded-xl border bg-card px-6 py-14"><EmptyHeader><EmptyMedia variant="icon"><Icon aria-hidden="true" /></EmptyMedia><h2 className="font-semibold">{items.length ? "Nenhum item neste estado" : `Nenhum ${singular} cadastrado`}</h2><p className="text-sm text-muted-foreground">{items.length ? "Escolha outro estado para consultar sua lista." : `Adicione um ${singular} para começar sua lista.`}</p></EmptyHeader></Empty>}
    </div>
  );
}
