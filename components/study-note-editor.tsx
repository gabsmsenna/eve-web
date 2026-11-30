import { type FormEvent, useState } from "react";
import { StudyMarkdown } from "@/components/study-markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestStudies, StudyRequestError, studyError } from "@/lib/studies";
import type { VaultIndex, VaultNote } from "@/lib/studies-contract";

const studyTextarea =
  "block w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";
export const studySelect =
  "h-9 min-w-0 max-w-full rounded-md border border-input bg-background px-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

export function StudyNoteEditor({
  index,
  note,
  linkCreated,
  onSave,
  onCancel,
}: {
  index: VaultIndex;
  note?: VaultNote;
  linkCreated: (path: string) => Promise<void>;
  onSave: (note: VaultNote) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("");
  const [draft, setDraft] = useState(note?.content ?? "");
  const [preview, setPreview] = useState(false);
  const [created, setCreated] = useState<VaultNote>();
  const [conflict, setConflict] = useState<VaultNote>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path =
    note?.path ??
    `${(folder ? `${folder}/` : "") + title.trim().replace(/\.md$/i, "")}.md`;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = title.trim().replace(/\.md$/i, "");
    if (
      !note &&
      !created &&
      (!name || name.startsWith(".") || /[\\/]/.test(name))
    ) {
      setError("Informe um título sem barras e sem ponto no início.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let saved = created;
      if (!saved) {
        const revision = (conflict ?? note)?.revision;
        saved = await requestStudies<VaultNote>(
          "/vault/note",
          revision ? "PUT" : "POST",
          {
            path,
            content: draft,
            ...(revision ? { revision } : {}),
          },
        );
        if (!note) setCreated(saved);
      }
      if (!note) await linkCreated(saved.path);
      onSave(saved);
    } catch (failure) {
      if (failure instanceof StudyRequestError && failure.payload.current) {
        setConflict(failure.payload.current);
        setPreview(false);
      }
      setError(studyError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="grid gap-4">
      <h2 className="break-words text-lg font-semibold">
        {note ? `Editar ${note.path.split("/").at(-1)}` : "Nova nota"}
      </h2>
      {!note && !created && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="grid gap-2">
            Título da nota
            <Input
              required
              maxLength={180}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={busy}
            />
          </Label>
          <Label className="grid min-w-0 gap-2">
            Pasta no vault
            <select
              className={studySelect}
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              disabled={busy}
            >
              <option value="">Raiz do vault</option>
              {index.folders.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
          </Label>
        </div>
      )}
      {created ? (
        <p role="status" className="text-sm">
          A nota foi gravada no vault. Salve o vínculo para incluí-la no
          caderno.
        </p>
      ) : (
        <>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={preview ? "ghost" : "outline"}
              aria-pressed={!preview}
              onClick={() => setPreview(false)}
            >
              Escrever
            </Button>
            <Button
              type="button"
              variant={preview ? "outline" : "ghost"}
              aria-pressed={preview}
              onClick={() => setPreview(true)}
            >
              Prévia
            </Button>
          </div>
          {preview ? (
            <div className="min-h-64 rounded-md border p-4">
              {draft ? (
                <StudyMarkdown content={draft} path={path} index={index} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Escreva algo para ver a prévia.
                </p>
              )}
            </div>
          ) : (
            <Label className="grid min-w-0 gap-2">
              Markdown
              <textarea
                className={`${studyTextarea} min-h-64`}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1_000_000}
                disabled={busy}
              />
            </Label>
          )}
        </>
      )}
      {conflict && (
        <Label className="grid min-w-0 gap-2">
          Versão do vault
          <textarea
            className={`${studyTextarea} min-h-32`}
            readOnly
            value={conflict.content}
          />
        </Label>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy
            ? "Salvando…"
            : created
              ? "Salvar vínculo"
              : conflict
                ? "Salvar meu rascunho"
                : "Salvar nota"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={busy}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
