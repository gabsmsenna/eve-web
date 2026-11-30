import { Plus } from "lucide-react";
import {
  type FormEvent,
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { Components } from "react-markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, parseDate, todayInEve } from "@/lib/dates";
import {
  type LibraryItem,
  type ReadingNote,
  readingNoteMaxLength,
  readingNoteSchema,
} from "@/lib/library";
import { addReadingNote } from "@/lib/use-library";

const Markdown = lazy(() => import("react-markdown"));
const noteHeadings = {
  h1: "h4",
  h2: "h5",
  h3: "h6",
  h4: "h6",
  h5: "h6",
} satisfies Components;

function formatNoteDate(value: string) {
  const date = parseDate(value);
  return date ? formatDate(date, { dateStyle: "medium" }) : value;
}

export function ReadingNotes({ book }: { book: LibraryItem }) {
  const id = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const noteText = useRef<HTMLTextAreaElement>(null);
  const attemptedNote = useRef<ReadingNote>(null);
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const notes = book.readingNotes
    .toReversed()
    .sort((a, b) => b.date.localeCompare(a.date));

  useEffect(() => {
    if (composing) noteText.current?.focus();
  }, [composing]);

  function closeComposer() {
    setComposing(false);
    setError("");
    attemptedNote.current = null;
    addButton.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date") ?? "");
    const text = String(form.get("text") ?? "");
    const previous = attemptedNote.current;
    const note = readingNoteSchema.safeParse({
      id:
        previous?.date === date && previous.text === text
          ? previous.id
          : crypto.randomUUID(),
      date,
      text,
    });
    if (!note.success) {
      setError("Informe uma data válida e escreva o texto da nota.");
      return;
    }

    attemptedNote.current = note.data;
    setError("");
    setSaving(true);
    try {
      await addReadingNote(book.id, note.data);
      closeComposer();
    } catch {
      setError("Não foi possível salvar a nota. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="space-y-3 border-t pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-title`} className="font-semibold">
          Notas de leitura
        </h3>
        <Button
          ref={addButton}
          type="button"
          variant="outline"
          aria-expanded={composing}
          aria-controls={`${id}-form`}
          aria-disabled={composing}
          onClick={() => setComposing(true)}
        >
          <Plus aria-hidden="true" />
          Adicionar nota
        </Button>
      </div>

      <div id={`${id}-form`} hidden={!composing}>
        {composing && (
          <form onSubmit={save}>
            <fieldset
              disabled={saving}
              className="grid min-w-0 gap-3 rounded-lg border bg-card p-3 sm:p-4"
            >
              <div className="grid gap-2 sm:max-w-48">
                <Label htmlFor={`${id}-date`}>Data da nota</Label>
                <Input
                  id={`${id}-date`}
                  name="date"
                  type="date"
                  required
                  defaultValue={todayInEve()}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-text`}>Texto da nota</Label>
                <textarea
                  ref={noteText}
                  id={`${id}-text`}
                  name="text"
                  aria-describedby={`${id}-format`}
                  required
                  maxLength={readingNoteMaxLength}
                  rows={4}
                  className="min-w-0 resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
                />
                <p
                  id={`${id}-format`}
                  className="text-xs text-muted-foreground"
                >
                  Aceita formatação em Markdown.
                </p>
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={closeComposer}>
                  Cancelar
                </Button>
                <Button type="submit">
                  {saving ? "Salvando…" : "Salvar nota"}
                </Button>
              </div>
            </fieldset>
          </form>
        )}
      </div>

      {notes.length ? (
        <ul
          aria-labelledby={`${id}-title`}
          className="grid gap-3 sm:grid-cols-2"
        >
          {notes.map((note) => (
            <li
              key={note.id}
              className="min-w-0 border-t-4 border-accent-foreground/25 bg-accent px-4 py-3 text-accent-foreground shadow-sm"
            >
              <time
                dateTime={note.date}
                className="text-xs font-semibold tabular-nums"
              >
                {formatNoteDate(note.date)}
              </time>
              <div className="reading-note-markdown mt-1.5 text-sm leading-relaxed [overflow-wrap:anywhere]">
                <Suspense fallback={<p>{note.text}</p>}>
                  <Markdown components={noteHeadings}>{note.text}</Markdown>
                </Suspense>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        !composing && (
          <p className="text-sm text-muted-foreground">
            Nenhuma nota de leitura ainda.
          </p>
        )
      )}
    </section>
  );
}
