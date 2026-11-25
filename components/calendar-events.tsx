import { CalendarDays } from "lucide-react";
import { calendarEventTime, upcomingCalendarEvents, type CalendarDayView } from "@/lib/google-calendar";

export function CalendarEvents({ calendar, day, upcomingFrom }: { calendar: CalendarDayView; day: string; upcomingFrom?: Date }) {
  const events = calendar.status === "ready"
    ? upcomingFrom ? upcomingCalendarEvents(calendar.events, upcomingFrom) : calendar.events
    : [];

  if (events.length) {
    return (
      <ul className="divide-y">
        {events.map(event => (
          <li key={event.id} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <span className="text-sm text-muted-foreground tabular-nums">{calendarEventTime(event, day)}</span>
            <span className="break-words text-sm font-medium">{event.title}</span>
          </li>
        ))}
      </ul>
    );
  }

  const message = {
    loading: "Carregando compromissos…",
    unconfigured: "Google Calendar não configurado",
    "wrong-address": "Abra a Eve no endereço configurado para acessar a agenda do Google",
    disconnected: "Google Calendar não conectado",
    expired: "A conexão com o Google Calendar expirou",
    unavailable: "Não foi possível atualizar os compromissos",
    ready: upcomingFrom ? "Sem próximos compromissos hoje" : "Sem compromissos neste dia",
  }[calendar.status];

  return (
    <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
      <CalendarDays className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
