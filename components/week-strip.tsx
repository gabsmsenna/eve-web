import { Link } from "react-router";
import { dateKey, formatDate, weekOf } from "@/lib/dates";

export function WeekStrip({ selected, today }: { selected: Date; today: string }) {
  return (
    <nav aria-label="Dias da semana" className="grid grid-cols-7 gap-1 sm:gap-2">
      {weekOf(selected).map(date => {
        const value = dateKey(date);
        const active = dateKey(selected) === value;
        return (
          <Link
            key={value}
            to={`/agenda?data=${value}`}
            aria-current={active ? "date" : undefined}
            aria-label={formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            className="grid min-h-16 min-w-0 justify-items-center rounded-lg px-1 py-2 hover:bg-muted aria-[current=date]:bg-accent aria-[current=date]:text-accent-foreground"
          >
            <span className="text-xs font-medium capitalize">{formatDate(date, { weekday: "short" }).replace(".", "")}</span>
            <span className="text-lg font-semibold tabular-nums">{date.getUTCDate()}</span>
            <span className={`mt-0.5 size-1 rounded-full ${value === today ? "bg-primary" : "bg-transparent"}`} aria-hidden />
          </Link>
        );
      })}
    </nav>
  );
}
