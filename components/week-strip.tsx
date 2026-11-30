import { Link } from "react-router";
import { dateKey, formatDate, weekOf } from "@/lib/dates";

export function WeekStrip({
  selected,
  today,
  hrefForDay = (day) => `/agenda?data=${day}`,
}: {
  selected: Date;
  today: string;
  hrefForDay?: (day: string) => string | null;
}) {
  return (
    <nav
      aria-label="Dias da semana"
      className="grid grid-cols-7 gap-1 sm:gap-2"
    >
      {weekOf(selected).map((date) => {
        const value = dateKey(date);
        const active = dateKey(selected) === value;
        const href = hrefForDay(value);
        const content = (
          <>
            <span className="text-xs font-medium capitalize">
              {formatDate(date, { weekday: "short" }).replace(".", "")}
            </span>
            <span className="text-lg font-semibold tabular-nums">
              {date.getUTCDate()}
            </span>
            <span
              className={`mt-0.5 size-1 rounded-full ${value === today ? "bg-primary" : "bg-transparent"}`}
              aria-hidden
            />
          </>
        );
        const label = formatDate(date, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        });
        const layout =
          "grid min-h-16 min-w-0 justify-items-center rounded-lg px-1 py-2";
        if (href === null) {
          return (
            <span key={value} className={`${layout} text-muted-foreground`}>
              {content}
            </span>
          );
        }
        return (
          <Link
            key={value}
            to={href}
            aria-current={active ? "date" : undefined}
            aria-label={label}
            className={`${layout} hover:bg-muted aria-[current=date]:bg-accent aria-[current=date]:text-accent-foreground`}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
