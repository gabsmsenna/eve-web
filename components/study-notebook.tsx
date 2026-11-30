import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Link2,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  StudyMarkdown,
  scrollToStudyHeading,
} from "@/components/study-markdown";
import { StudyNoteEditor } from "@/components/study-note-editor";
import {
  NotebookDialog,
  noteTitle,
  VaultPicker,
} from "@/components/study-notebook-dialogs";
import { NotebookMaterials } from "@/components/study-notebook-materials";
import { Button } from "@/components/ui/button";
import {
  notebookUrl,
  requestStudies,
  StudyRequestError,
  studyError,
} from "@/lib/studies";
import type {
  Notebook,
  NotebookWrite,
  VaultIndex,
  VaultNote,
} from "@/lib/studies-contract";

export function StudyNotebook({
  notebook,
  onUpdate,
}: {
  notebook: Notebook;
  onUpdate: (notebook: Notebook) => void;
}) {
  const [params, setParams] = useSearchParams();
  const path = params.get("nota");
  const [note, setNote] = useState<VaultNote>();
  const [index, setIndex] = useState<VaultIndex>();
  const [vaultError, setVaultError] = useState("");
  const [noteError, setNoteError] = useState("");
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [editor, setEditor] = useState<"new" | "edit">();
  const [reopenCount, setReopenCount] = useState(0);
  const [picker, setPicker] = useState<"link" | "replace">();
  const [busy, setBusy] = useState(false);
  const [indexLoading, setIndexLoading] = useState(false);
  const fragment = useRef<string | undefined>(undefined);
  const reader = useRef<HTMLElement>(null);
  const notebookId = notebook.id;

  useEffect(() => {
    const abort = new AbortController();
    void requestStudies<VaultIndex>("/vault", "GET", undefined, abort.signal)
      .then(setIndex)
      .catch((failure) => {
        if (!abort.signal.aborted) setVaultError(studyError(failure));
      });
    return () => abort.abort();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Reopening the same note must reread its file.
  useEffect(() => {
    const abort = new AbortController();
    setNote(undefined);
    setNoteError("");
    setUnavailable(false);
    setEditor(undefined);
    if (!path) return;
    void requestStudies<VaultNote>(
      `/vault/note?path=${encodeURIComponent(path)}`,
      "GET",
      undefined,
      abort.signal,
    )
      .then((saved) => {
        if (!abort.signal.aborted) setNote(saved);
      })
      .catch((failure) => {
        if (abort.signal.aborted) return;
        const missing =
          failure instanceof StudyRequestError && failure.status === 404;
        setUnavailable(missing);
        setNoteError(
          missing
            ? "Nota indisponível no vault. Ela pode ter sido movida ou renomeada."
            : studyError(failure),
        );
      });
    return () => abort.abort();
  }, [path, reopenCount]);

  useEffect(() => {
    if (note && index && fragment.current) {
      scrollToStudyHeading(fragment.current);
      fragment.current = undefined;
    }
  }, [note, index]);

  useEffect(() => {
    void requestStudies(
      `/notebooks/${encodeURIComponent(notebookId)}/open`,
      "POST",
    ).catch((failure) => setError(studyError(failure)));
  }, [notebookId]);

  async function refreshIndex() {
    setIndexLoading(true);
    setVaultError("");
    try {
      const refreshed = await requestStudies<VaultIndex>("/vault");
      setIndex(refreshed);
      return refreshed;
    } catch (failure) {
      setVaultError(studyError(failure));
      return undefined;
    } finally {
      setIndexLoading(false);
    }
  }

  async function pick(mode: "link" | "replace") {
    if (await refreshIndex()) setPicker(mode);
  }

  function selectNote(nextPath?: string, heading?: string) {
    if (nextPath === path) {
      if (heading) {
        scrollToStudyHeading(heading);
      } else if (path) {
        setReopenCount((value) => value + 1);
        void refreshIndex();
        scrollToReader();
      }
      return;
    }
    fragment.current = heading;
    const next = new URLSearchParams({ caderno: notebookId });
    if (nextPath) next.set("nota", nextPath);
    setParams(next);
    if (nextPath) scrollToReader();
  }

  function scrollToReader() {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      reader.current?.scrollIntoView({ block: "start" });
    }
  }

  async function update(changes: Partial<NotebookWrite>, base = notebook) {
    setBusy(true);
    setError("");
    try {
      const saved = await requestStudies<Notebook>(
        `/notebooks/${encodeURIComponent(notebookId)}`,
        "PUT",
        { ...base, ...changes },
      );
      onUpdate(saved);
      return saved;
    } finally {
      setBusy(false);
    }
  }

  async function linkCreated(createdPath: string) {
    const latest = (await requestStudies<Notebook[]>("/notebooks")).find(
      ({ id }) => id === notebookId,
    );
    if (!latest)
      throw new StudyRequestError(404, { message: "Caderno indisponível." });
    if (latest.notes.includes(createdPath)) {
      onUpdate(latest);
    } else {
      await update({ notes: [...latest.notes, createdPath] }, latest);
    }
  }

  async function saveLinks(paths: string[]) {
    if (picker === "replace" && path) {
      const replaced = notebook.notes.map((entry) =>
        entry === path ? paths[0] : entry,
      );
      await update({ notes: [...new Set(replaced)] });
      selectNote(paths[0]);
    } else {
      await update({ notes: [...new Set([...notebook.notes, ...paths])] });
    }
  }

  async function remove(pathToRemove: string) {
    try {
      await update({
        notes: notebook.notes.filter((entry) => entry !== pathToRemove),
      });
      if (path === pathToRemove) selectNote();
    } catch (failure) {
      setError(studyError(failure));
    }
  }

  const obsidian =
    index && note
      ? `obsidian://open?vault=${encodeURIComponent(index.name)}&file=${encodeURIComponent(note.path)}`
      : null;

  return (
    <div className="space-y-5">
      <Link
        to="/estudos"
        className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-accent-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Estudos
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-[2rem] font-semibold tracking-tight">
            {notebook.title}
          </h1>
          {notebook.objective && (
            <p className="mt-1 max-w-[70ch] break-words text-sm text-muted-foreground">
              {notebook.objective}
            </p>
          )}
          {notebook.nextAction && (
            <p className="mt-3 break-words text-sm">
              <span className="font-medium">Próxima ação</span>{" "}
              <span className="text-muted-foreground">
                {notebook.nextAction}
              </span>
            </p>
          )}
        </div>
        {!editor && (
          <NotebookDialog
            notebook={notebook}
            disabled={busy}
            save={async (data) => {
              await update(data);
            }}
          />
        )}
      </header>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {vaultError && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
          <p role="alert" className="text-sm text-destructive">
            {vaultError}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={indexLoading}
            onClick={() =>
              void refreshIndex().then((refreshed) => {
                if (refreshed && noteError)
                  setReopenCount((value) => value + 1);
              })
            }
          >
            Reconectar vault
          </Button>
        </div>
      )}
      <div className="grid items-start overflow-hidden rounded-xl border bg-card lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2.4fr)]">
        <aside className="min-w-0 space-y-5 border-b p-4 lg:border-r lg:border-b-0">
          <section aria-labelledby="notebook-notes" className="space-y-3">
            <h2 id="notebook-notes" className="text-lg font-semibold">
              Notas
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={!!editor || !index || busy || indexLoading}
                onClick={() => {
                  setEditor("new");
                  scrollToReader();
                }}
              >
                <Plus aria-hidden />
                Nova nota
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!!editor || !index || busy || indexLoading}
                onClick={() => void pick("link")}
              >
                <Link2 aria-hidden />
                Vincular notas
              </Button>
            </div>
            {notebook.notes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Crie uma nota no vault ou vincule uma que você já escreveu.
              </p>
            )}
            <ul className="divide-y">
              {notebook.notes.map((entry) => (
                <li
                  key={entry}
                  className="flex items-center justify-between gap-1 py-1"
                >
                  <button
                    type="button"
                    aria-current={entry === path ? "true" : undefined}
                    disabled={!!editor || busy}
                    onClick={() => selectNote(entry)}
                    className="min-w-0 flex-1 rounded-md px-2 py-2 text-left text-sm hover:bg-muted disabled:opacity-60 aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground"
                  >
                    <span className="block break-words font-medium">
                      {noteTitle(entry)}
                    </span>
                    <span
                      className="block break-all text-xs text-muted-foreground"
                      aria-hidden="true"
                    >
                      {entry}
                    </span>
                  </button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Desvincular ${noteTitle(entry)}`}
                    disabled={!!editor || busy}
                    onClick={() => void remove(entry)}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
          <NotebookMaterials
            notebook={notebook}
            update={update}
            disabled={!!editor || busy}
          />
        </aside>
        <section
          aria-label="Leitura e edição de notas"
          ref={reader}
          className="min-h-80 min-w-0 scroll-mt-20 p-4 sm:p-6"
        >
          {editor && index ? (
            <StudyNoteEditor
              key={editor === "edit" ? note?.path : "new"}
              index={index}
              note={editor === "edit" ? note : undefined}
              linkCreated={linkCreated}
              onCancel={() => setEditor(undefined)}
              onSave={(saved) => {
                setEditor(undefined);
                setNote(saved);
                if (saved.path !== path) selectNote(saved.path);
                void refreshIndex();
              }}
            />
          ) : note && index && note.path === path ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold">
                    {noteTitle(note.path)}
                  </h2>
                  <p className="break-all text-xs text-muted-foreground">
                    {note.path}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditor("edit")}
                  >
                    Editar nota
                  </Button>
                  {obsidian && (
                    <Button asChild variant="ghost">
                      <a href={obsidian}>
                        Abrir no Obsidian <ArrowUpRight aria-hidden />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
              <StudyMarkdown
                content={note.content}
                path={note.path}
                index={index}
                notebookId={notebookId}
                openNote={selectNote}
              />
            </>
          ) : noteError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                {noteError}
              </p>
              {unavailable && path && notebook.notes.includes(path) && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={indexLoading || busy}
                  onClick={() => void pick("replace")}
                >
                  Religar nota
                </Button>
              )}
            </div>
          ) : path ? (
            <p role="status" className="text-sm text-muted-foreground">
              {vaultError
                ? "Reconecte o vault para carregar a nota."
                : "Carregando nota…"}
            </p>
          ) : (
            <div className="grid min-h-64 place-content-center justify-items-center gap-2 text-center">
              <FileText className="size-6 text-muted-foreground" aria-hidden />
              <p className="text-sm text-muted-foreground">
                Selecione uma nota para ler ou editar.
              </p>
            </div>
          )}
        </section>
      </div>
      {picker && index && (
        <VaultPicker
          index={index}
          exclude={picker === "link" ? notebook.notes : path ? [path] : []}
          replacing={picker === "replace"}
          onClose={() => setPicker(undefined)}
          onSave={saveLinks}
        />
      )}
    </div>
  );
}

export function NotebookList({
  notebooks,
  error,
  loading,
  create,
  reload,
}: {
  notebooks: Notebook[];
  error: string;
  loading: boolean;
  create: (data: NotebookWrite) => Promise<void>;
  reload: () => void;
}) {
  return (
    <section aria-labelledby="studies-notebooks" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="studies-notebooks"
          className="text-lg font-semibold tracking-tight"
        >
          Cadernos
        </h2>
        <NotebookDialog save={create} disabled={loading || !!error} />
      </div>
      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button variant="outline" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      ) : loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando cadernos…
        </p>
      ) : notebooks.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          Crie um caderno para reunir materiais e notas do Obsidian por objetivo
          de estudo.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {notebooks.map((entry) => (
            <li key={entry.id}>
              <Link
                className="flex items-start justify-between gap-4 rounded-md px-4 py-3.5 hover:bg-muted"
                to={notebookUrl(entry.id)}
              >
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{entry.title}</span>
                  {entry.objective && (
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {entry.objective}
                    </span>
                  )}
                  {entry.nextAction && (
                    <span className="mt-1 block text-sm text-accent-foreground">
                      {entry.nextAction}
                    </span>
                  )}
                </span>
                <ArrowUpRight
                  className="mt-1 size-4 shrink-0 text-accent-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
