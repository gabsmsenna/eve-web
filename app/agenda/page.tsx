import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { CalendarEvents } from "@/components/calendar-events";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { WeekStrip } from "@/components/week-strip";
import { calendarSettingsPath } from "@/lib/calendar-contract";
import {
  dateKey,
  formatDate,
  parseDate,
  shiftDay,
  todayInEve,
} from "@/lib/dates";
import { useCalendarDay } from "@/lib/google-calendar";

export default function AgendaPage() {
  const [searchParams] = useSearchParams();
  const [data, ...otherDates] = searchParams.getAll("data");
  const today = todayInEve();
  const selected =
    (data && otherDates.length === 0 ? parseDate(data) : null) ??
    new Date(today + "T12:00:00Z");
  const calendar = useCalendarDay(dateKey(selected));

  return (
    <div className="space-y-8">
      <title>Agenda · Eve</title>
      <header>
        <h1 className="text-[2rem] font-semibold tracking-tight">Agenda</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Consulte o dia e navegue pela semana.
        </p>
      </header>
      <Card
        role="region"
        aria-labelledby="week-title"
        className="gap-5 py-4 shadow-none sm:py-6"
      >
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <h2 id="week-title" className="font-semibold first-letter:uppercase">
            {formatDate(selected, { month: "long", year: "numeric" })}
          </h2>
          <ButtonGroup aria-label="Navegação da semana">
            <Button variant="outline" size="icon" asChild>
              <Link
                to={`/agenda?data=${dateKey(shiftDay(selected, -7))}`}
                aria-label="Semana anterior"
              >
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={`/agenda?data=${today}`}>Hoje</Link>
            </Button>
            <Button variant="outline" size="icon" asChild>
              <Link
                to={`/agenda?data=${dateKey(shiftDay(selected, 7))}`}
                aria-label="Próxima semana"
              >
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </ButtonGroup>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          <WeekStrip selected={selected} today={today} />
        </CardContent>
      </Card>
      <Card
        role="region"
        aria-labelledby="day-title"
        className="gap-3 shadow-none"
      >
        <CardHeader>
          <h2
            id="day-title"
            className="text-lg font-semibold first-letter:uppercase"
          >
            {formatDate(selected, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <CalendarEvents
            calendar={calendar}
            day={dateKey(selected)}
            statusDisplay="panel"
          />
          {calendar.status !== "ready" && calendar.status !== "loading" && (
            <Link
              to={calendarSettingsPath}
              className="inline-block rounded-sm text-sm font-medium text-accent-foreground hover:underline"
            >
              Ver configurações de integração
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
