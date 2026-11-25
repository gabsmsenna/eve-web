import { Link, useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CalendarEvents } from "@/components/calendar-events";
import { Button } from "@/components/ui/button";
import { WeekStrip } from "@/components/week-strip";
import { dateKey, formatDate, parseDate, shiftDay, todayInEve } from "@/lib/dates";
import { useCalendarDay } from "@/lib/google-calendar";
import { calendarSettingsPath } from "@/lib/calendar-contract";

export default function AgendaPage() {
  const [searchParams] = useSearchParams();
  const [data, ...otherDates] = searchParams.getAll("data");
  const today = todayInEve();
  const selected = (data && otherDates.length === 0 ? parseDate(data) : null) ?? new Date(today + "T12:00:00Z");
  const calendar = useCalendarDay(dateKey(selected));

  return (
    <div className="space-y-8">
      <title>Agenda · Eve</title>
      <header>
        <h1 className="text-[2rem] font-semibold tracking-tight">Agenda</h1>
        <p className="mt-1 text-sm text-muted-foreground">Consulte o dia e navegue pela semana.</p>
      </header>
      <section className="rounded-xl border bg-card p-4 sm:p-6" aria-labelledby="week-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 id="week-title" className="font-semibold first-letter:uppercase">{formatDate(selected, { month: "long", year: "numeric" })}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" asChild><Link to={`/agenda?data=${dateKey(shiftDay(selected, -7))}`} aria-label="Semana anterior"><ChevronLeft aria-hidden /></Link></Button>
            <Button variant="outline" asChild><Link to={`/agenda?data=${today}`}>Hoje</Link></Button>
            <Button variant="outline" size="icon" asChild><Link to={`/agenda?data=${dateKey(shiftDay(selected, 7))}`} aria-label="Próxima semana"><ChevronRight aria-hidden /></Link></Button>
          </div>
        </div>
        <WeekStrip selected={selected} today={today} />
      </section>
      <section className="rounded-xl border bg-card p-6" aria-labelledby="day-title">
        <h2 id="day-title" className="mb-2 text-lg font-semibold first-letter:uppercase">{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <CalendarEvents calendar={calendar} day={dateKey(selected)} />
        {calendar.status !== "ready" && calendar.status !== "loading" && (
          <Link to={calendarSettingsPath} className="rounded-sm text-sm font-medium text-accent-foreground hover:underline">
            Ver configurações de integração
          </Link>
        )}
      </section>
    </div>
  );
}
