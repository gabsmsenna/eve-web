import { Link } from "react-router";
import { ArrowUpRight, BookOpen, GraduationCap } from "lucide-react";
import { mangaEditionLabel, sections } from "@/lib/library";
import { useLibrary } from "@/lib/use-library";

export function TodayLibrary() {
  const items = useLibrary();
  return (
    <section aria-labelledby="continue-heading" className="min-w-0 rounded-xl border bg-card p-5 sm:p-6">
      <h2 id="continue-heading" className="text-lg font-semibold tracking-tight">Continue de onde parou</h2>
      <ul className="mt-3 divide-y">
        {(["study", "reading"] as const).map(section => {
          const { href, title } = sections[section];
          const item = items
            .filter(value => value.section === section && value.status === "active")
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
          const Icon = section === "study" ? GraduationCap : BookOpen;
          const detail = item ? (section === "study" && item.nextAction) || mangaEditionLabel(item) || title : "Nenhum item em andamento";
          return (
            <li key={section}>
              <Link to={item ? `${href}?item=${encodeURIComponent(item.id)}` : href} className="flex items-start gap-3 rounded-md py-4 hover:text-accent-foreground">
                <Icon className="mt-0.5 size-5 shrink-0 text-accent-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <strong className="block break-words text-sm font-semibold">{item?.title ?? title}</strong>
                  <span className="mt-1 block break-words text-sm text-muted-foreground">{detail}</span>
                </span>
                <ArrowUpRight className="mt-0.5 size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function EveNote() {
  const hasActiveItem = useLibrary().some(item => item.status === "active");

  if (hasActiveItem) return null;

  return (
    <section aria-label="Mensagem da Eve" className="flex items-center gap-4 border-t px-1 pt-5">
      <div className="grid size-12 shrink-0 place-items-end justify-center overflow-hidden rounded-full bg-muted">
        <img src="/eve.png" width={35} height={58} className="h-auto translate-y-3" alt="" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold">Eve</p>
        <p className="mt-0.5 text-sm text-muted-foreground">Marque uma leitura ou um estudo como em andamento para retomá-lo por aqui.</p>
      </div>
    </section>
  );
}
