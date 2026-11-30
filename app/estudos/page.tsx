import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LibraryView } from "@/components/library-view";
import { NotebookList, StudyNotebook } from "@/components/study-notebook";
import { Button } from "@/components/ui/button";
import { notebookUrl, requestStudies, studyError } from "@/lib/studies";
import type { Notebook, NotebookWrite } from "@/lib/studies-contract";

export default function StudiesPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = () => setLoading(true);
  const selectedId = searchParams.get("caderno");
  const [item, ...otherItems] = searchParams.getAll("item");
  const notebook = notebooks.find(({ id }) => selectedId === id);

  useEffect(() => {
    if (!loading) return;
    const abort = new AbortController();
    setError("");
    void requestStudies<Notebook[]>(
      "/notebooks",
      "GET",
      undefined,
      abort.signal,
    )
      .then((entries) => {
        if (!abort.signal.aborted) setNotebooks(entries);
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setError(studyError(failure));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [loading]);

  async function create(data: NotebookWrite) {
    const saved = await requestStudies<Notebook>("/notebooks", "POST", data);
    setNotebooks((entries) => [saved, ...entries]);
    void navigate(notebookUrl(saved.id));
  }

  return (
    <>
      <title>Estudos · Eve</title>
      {notebook ? (
        <StudyNotebook
          key={notebook.id}
          notebook={notebook}
          onUpdate={(saved) =>
            setNotebooks((entries) =>
              entries.map((entry) => (entry.id === saved.id ? saved : entry)),
            )
          }
        />
      ) : selectedId ? (
        <div className="space-y-4">
          <Link
            to="/estudos"
            className="text-sm text-accent-foreground hover:underline"
          >
            Voltar para Estudos
          </Link>
          {loading ? (
            <p role="status">Carregando caderno…</p>
          ) : (
            <>
              <p role="alert" className="text-sm text-destructive">
                {error || "Caderno indisponível."}
              </p>
              {error && (
                <Button variant="outline" onClick={reload}>
                  Tentar novamente
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <LibraryView
          section="study"
          selectedId={otherItems.length === 0 ? item : undefined}
        >
          <NotebookList
            notebooks={notebooks}
            error={error}
            loading={loading}
            create={create}
            reload={reload}
          />
        </LibraryView>
      )}
    </>
  );
}
