import { Plus, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { studySelect } from "@/components/study-note-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { studyError } from "@/lib/studies";
import type { Notebook, NotebookWrite } from "@/lib/studies-contract";
import { useLibrary } from "@/lib/use-library";

export function NotebookMaterials({
  notebook,
  update,
  disabled,
}: {
  notebook: Notebook;
  update: (changes: Partial<NotebookWrite>) => Promise<unknown>;
  disabled: boolean;
}) {
  const items = useLibrary().filter((item) => item.section === "study");
  const [mode, setMode] = useState<"material" | "link">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(changes: Partial<NotebookWrite>) {
    setBusy(true);
    setError("");
    try {
      await update(changes);
      setMode(undefined);
    } catch (failure) {
      setError(studyError(failure));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mode === "material") {
      void change({
        materialIds: [...notebook.materialIds, String(form.get("material"))],
      });
    } else {
      const url = String(form.get("url")).trim();
      if (notebook.links.some((entry) => entry.url === url)) {
        setError("Este link já está no caderno.");
        return;
      }
      void change({
        links: [...notebook.links, { title: String(form.get("title")), url }],
      });
    }
  }

  return (
    <section
      aria-labelledby="notebook-materials"
      className="min-w-0 space-y-3 border-t pt-4"
    >
      <h2 id="notebook-materials" className="text-lg font-semibold">
        Materiais
      </h2>
      {notebook.materialIds.length + notebook.links.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Vincule um material do Eve ou adicione um link de referência.
        </p>
      )}
      <ul className="divide-y">
        {notebook.materialIds.map((id) => {
          const item = items.find((entry) => entry.id === id);
          return (
            <li
              key={id}
              className="flex items-center justify-between gap-1 py-1.5 text-sm"
            >
              {item ? (
                <Link
                  className="min-w-0 break-words text-accent-foreground hover:underline"
                  to={`/estudos?item=${encodeURIComponent(id)}`}
                >
                  {item.title}
                </Link>
              ) : (
                <span className="text-muted-foreground">
                  Material indisponível
                </span>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Desvincular ${item?.title ?? "material indisponível"}`}
                disabled={disabled || busy}
                onClick={() =>
                  void change({
                    materialIds: notebook.materialIds.filter(
                      (entry) => entry !== id,
                    ),
                  })
                }
              >
                <X aria-hidden />
              </Button>
            </li>
          );
        })}
        {notebook.links.map((entry) => (
          <li
            key={entry.url}
            className="flex items-center justify-between gap-1 py-1.5 text-sm"
          >
            <a
              className="min-w-0 break-words text-accent-foreground hover:underline"
              href={entry.url}
              target="_blank"
              rel="noreferrer"
            >
              {entry.title}
            </a>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Remover ${entry.title}`}
              disabled={disabled || busy}
              onClick={() =>
                void change({
                  links: notebook.links.filter(({ url }) => url !== entry.url),
                })
              }
            >
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      {mode ? (
        <form className="grid gap-3" onSubmit={submit}>
          {mode === "material" ? (
            <Label className="grid min-w-0 gap-2">
              Material do Eve
              <select
                name="material"
                className={studySelect}
                defaultValue=""
                required
              >
                <option value="" disabled>
                  Selecione um material
                </option>
                {items
                  .filter((item) => !notebook.materialIds.includes(item.id))
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
              </select>
            </Label>
          ) : (
            <>
              <Label className="grid gap-2">
                Título do link
                <Input name="title" required maxLength={120} />
              </Label>
              <Label className="grid gap-2">
                Endereço do link
                <Input
                  name="url"
                  type="url"
                  required
                  maxLength={2048}
                  placeholder="https://"
                />
              </Label>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={disabled || busy}>
              {busy ? "Salvando…" : "Adicionar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMode(undefined)}
              disabled={busy}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => setMode("material")}
          >
            <Plus aria-hidden />
            Material do Eve
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => setMode("link")}
          >
            <Plus aria-hidden />
            Link
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
