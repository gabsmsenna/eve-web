import { Pencil, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { studySelect } from "@/components/study-note-editor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { studyError } from "@/lib/studies";
import type {
  Notebook,
  NotebookWrite,
  VaultIndex,
} from "@/lib/studies-contract";

export function noteTitle(path: string) {
  return path.split("/").at(-1)?.replace(/\.md$/i, "") ?? path;
}

export function NotebookDialog({
  notebook,
  save,
  disabled,
}: {
  notebook?: Notebook;
  save: (data: NotebookWrite) => Promise<void>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={notebook ? "outline" : "default"} disabled={disabled}>
          {notebook ? <Pencil aria-hidden /> : <Plus aria-hidden />}
          {notebook ? "Editar caderno" : "Novo caderno"}
        </Button>
      </DialogTrigger>
      {open && (
        <NotebookForm
          notebook={notebook}
          save={async (data) => {
            await save(data);
            setOpen(false);
          }}
        />
      )}
    </Dialog>
  );
}

function NotebookForm({
  notebook,
  save,
}: {
  notebook?: Notebook;
  save: (data: NotebookWrite) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await save({
        title: String(form.get("title")).trim(),
        objective: String(form.get("objective")).trim(),
        nextAction: String(form.get("nextAction")).trim(),
        notes: notebook?.notes ?? [],
        materialIds: notebook?.materialIds ?? [],
        links: notebook?.links ?? [],
      });
    } catch (failure) {
      setError(studyError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogContent>
      <DialogTitle>{notebook ? "Editar caderno" : "Novo caderno"}</DialogTitle>
      <DialogDescription>
        Reúna materiais e notas para um objetivo de estudo.
      </DialogDescription>
      <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
        <Label className="grid gap-2">
          Título do caderno
          <Input
            name="title"
            defaultValue={notebook?.title}
            required
            maxLength={120}
          />
        </Label>
        <Label className="grid gap-2">
          Objetivo
          <Input
            name="objective"
            defaultValue={notebook?.objective}
            maxLength={600}
          />
        </Label>
        <Label className="grid gap-2">
          Próxima ação
          <Input
            name="nextAction"
            defaultValue={notebook?.nextAction}
            maxLength={280}
          />
        </Label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Salvar caderno"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function VaultPicker({
  index,
  exclude,
  replacing,
  onClose,
  onSave,
}: {
  index: VaultIndex;
  exclude: string[];
  replacing: boolean;
  onClose: () => void;
  onSave: (paths: string[]) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const searchKey = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const visible = index.notes.filter(
    (path) =>
      !exclude.includes(path) &&
      (!folder ||
        (folder === "/"
          ? !path.includes("/")
          : path.startsWith(`${folder}/`))) &&
      searchKey(path).includes(searchKey(search.trim())),
  );

  async function save() {
    setBusy(true);
    setError("");
    try {
      await onSave(selected);
      onClose();
    } catch (failure) {
      setError(studyError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogTitle>
          {replacing ? "Religar nota" : "Vincular notas do Obsidian"}
        </DialogTitle>
        <DialogDescription>{index.name}</DialogDescription>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <Label className="grid min-w-0 gap-2">
            Buscar notas no vault
            <Input
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </Label>
          <Label className="grid min-w-0 gap-2">
            Filtrar por pasta
            <select
              className={studySelect}
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
            >
              <option value="">Todas as pastas</option>
              <option value="/">Raiz do vault</option>
              {index.folders.map((entry) => (
                <option key={entry}>{entry}</option>
              ))}
            </select>
          </Label>
        </div>
        <ul className="max-h-[42dvh] min-h-32 divide-y overflow-y-auto rounded-md border">
          {visible.map((path) => (
            <li key={path}>
              <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-muted">
                <input
                  type={replacing ? "radio" : "checkbox"}
                  name={replacing ? "replacement" : undefined}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  checked={selected.includes(path)}
                  onChange={(event) =>
                    setSelected(
                      replacing
                        ? [path]
                        : event.target.checked
                          ? [...selected, path]
                          : selected.filter((entry) => entry !== path),
                    )
                  }
                />
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{noteTitle(path)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {path}
                  </span>
                </span>
              </label>
            </li>
          ))}
          {!visible.length && (
            <li className="p-4 text-sm text-muted-foreground">
              Nenhuma nota disponível com esse filtro.
            </li>
          )}
        </ul>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            type="button"
            disabled={!selected.length || busy}
            onClick={() => void save()}
          >
            {busy
              ? "Salvando…"
              : replacing
                ? "Salvar vínculo"
                : selected.length
                  ? `Vincular ${selected.length} ${selected.length === 1 ? "nota" : "notas"}`
                  : "Vincular notas"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
