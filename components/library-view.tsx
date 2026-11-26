import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, GraduationCap, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sections, statuses, librarySchema, type LibraryItem, type LibrarySection } from "@/lib/library";
import { updateLibrary, useLibrary } from "@/lib/use-library";

function ItemEditor({ section, item }: { section: LibrarySection; item?: LibraryItem }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const { singular } = sections[section];

  function changeOpen(value: boolean) {
    setOpen(value);
    setError("");
    setRemoving(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = librarySchema.safeParse({
      id: item?.id ?? window.crypto.randomUUID(),
      section,
      title: form.get("title"),
      status: form.get("status"),
      nextAction: form.get("nextAction"),
      updatedAt: new Date().toISOString(),
    });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    try {
      updateLibrary(items => item
        ? items.map(existing => existing.id === item.id ? result.data : existing)
        : [...items, result.data]);
      changeOpen(false);
    } catch {
      setError("Não foi possível salvar no navegador. Confira o armazenamento e tente novamente.");
    }
  }

  function remove() {
    try {
      updateLibrary(items => items.filter(existing => existing.id !== item?.id));
      changeOpen(false);
    } catch {
      setError("Não foi possível excluir. Tente novamente.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        {item
          ? <Button variant="outline" aria-label={`Editar ${item.title}`}>Editar</Button>
          : <Button><Plus aria-hidden="true" />Adicionar {singular}</Button>}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{removing ? `Excluir ${singular}?` : `${item ? "Editar" : "Adicionar"} ${singular}`}</DialogTitle>
          <DialogDescription>{removing ? `“${item?.title}” será removido da sua lista.` : "Registre o título, o estado e o próximo passo."}</DialogDescription>
        </DialogHeader>
        {removing ? (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(false)}>Voltar</Button>
            <Button type="button" className="bg-destructive text-white dark:text-background" onClick={remove}>Excluir</Button>
          </DialogFooter>
        ) : (
          <form onSubmit={save} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="item-title">Título</Label>
              <Input id="item-title" name="title" required maxLength={160} defaultValue={item?.title} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="item-status">Estado</Label>
              <Select name="status" defaultValue={item?.status ?? "planned"}>
                <SelectTrigger id="item-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.entries(statuses).map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="item-next">Próxima ação</Label>
              <Input id="item-next" name="nextAction" maxLength={240} defaultValue={item?.nextAction} />
            </div>
            <DialogFooter>
              {item && <Button type="button" variant="ghost" className="text-destructive sm:mr-auto" onClick={() => setRemoving(true)}>Excluir</Button>}
              <Button type="submit">Salvar</Button>
            </DialogFooter>
          </form>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

export function LibraryView({ section, selectedId }: { section: LibrarySection; selectedId?: string }) {
  const [filter, setFilter] = useState<"all" | LibraryItem["status"]>("all");
  const { title, subtitle, singular } = sections[section];
  const items = useLibrary()
    .filter(item => item.section === section)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const visible = items.filter(item => filter === "all" || item.status === filter);
  const highlightedId = visible.find(item => item.id === selectedId)?.id;
  const Icon = section === "study" ? GraduationCap : BookOpen;

  useEffect(() => {
    if (highlightedId) document.getElementById(`item-${highlightedId}`)?.focus();
  }, [highlightedId]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <ItemEditor section={section} />
      </header>
      {items.length ? (
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          {([["all", "Todos"], ...Object.entries(statuses)] as [typeof filter, string][]).map(([id, label]) => (
            <Button key={id} variant="outline" aria-pressed={filter === id} className="aria-pressed:bg-accent aria-pressed:text-accent-foreground" onClick={() => setFilter(id)}>{label}</Button>
          ))}
        </div>
      ) : null}
      {visible.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {visible.map(item => (
            <li key={item.id} id={`item-${item.id}`} tabIndex={-1} data-selected={item.id === highlightedId} className="flex scroll-mt-5 items-start justify-between gap-4 p-5 data-[selected=true]:bg-accent">
              <div className="min-w-0">
                <p className="text-xs font-medium text-accent-foreground">{statuses[item.status]}</p>
                <h2 className="mt-1 break-words font-semibold">{item.title}</h2>
                {item.nextAction && <p className="mt-1 break-words text-sm text-muted-foreground">{item.nextAction}</p>}
              </div>
              <ItemEditor section={section} item={item} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="rounded-xl border border-solid bg-card px-6 py-14">
          <EmptyHeader>
            <EmptyMedia>
              <Icon className="size-7 text-accent-foreground" aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              <h2>{items.length ? "Nenhum item neste estado" : `Nenhum ${singular} cadastrado`}</h2>
            </EmptyTitle>
            <EmptyDescription>{items.length ? "Escolha outro estado para consultar sua lista." : `Adicione um ${singular} para começar sua lista.`}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
