import { CalendarDays, ChevronDown, CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { CalendarEvent } from "@/lib/calendar-contract";
import {
  type CalendarDayView,
  calendarEventTime,
  upcomingCalendarEvents,
} from "@/lib/google-calendar";

function descriptionText(value: string) {
  if (!/[<&]/.test(value)) return value;

  // Parse in an inert template and render only text from the calendar description.
  const template = document.createElement("template");
  template.innerHTML = value;
  for (const node of template.content.querySelectorAll("script, style"))
    node.remove();
  for (const node of template.content.querySelectorAll(
    "br, p, div, li, blockquote",
  ))
    node.after("\n");
  return template.content.textContent?.trim();
}

function EventDetails({ event }: { event: CalendarEvent }) {
  const description = event.description && descriptionText(event.description);
  const { title, location, eventUrl, videoUrl } = event;

  if (!description && !location && !eventUrl && !videoUrl) {
    return <span className="wrap-anywhere text-sm font-medium">{title}</span>;
  }

  return (
    <details className="group min-w-0">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-2 rounded-sm text-sm font-medium hover:text-accent-foreground [&::-webkit-details-marker]:hidden">
        <span className="wrap-anywhere">{title}</span>
        <ChevronDown
          className="mt-0.5 size-4 shrink-0 text-muted-foreground group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="mt-3 space-y-3 wrap-anywhere text-sm">
        {location && (
          <dl>
            <dt className="font-medium">Local</dt>
            <dd className="text-muted-foreground">{location}</dd>
          </dl>
        )}
        {description && (
          <dl>
            <dt className="font-medium">Descrição</dt>
            <dd className="whitespace-pre-wrap text-muted-foreground">
              {description}
            </dd>
          </dl>
        )}
        {(videoUrl || eventUrl) && (
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {videoUrl && (
              <a
                className="rounded-sm font-medium text-accent-foreground underline"
                href={videoUrl}
                target="_blank"
                rel="noreferrer"
              >
                Entrar na videochamada
              </a>
            )}
            {eventUrl && (
              <a
                className="rounded-sm font-medium text-accent-foreground underline"
                href={eventUrl}
                target="_blank"
                rel="noreferrer"
              >
                Abrir no Google Calendar
              </a>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

export function CalendarEvents({
  calendar,
  day,
  upcomingFrom,
  statusDisplay = "inline",
}: {
  calendar: CalendarDayView;
  day: string;
  upcomingFrom?: Date;
  statusDisplay?: "inline" | "panel";
}) {
  const events =
    calendar.status === "ready"
      ? upcomingFrom
        ? upcomingCalendarEvents(calendar.events, upcomingFrom)
        : calendar.events
      : [];

  if (events.length) {
    return (
      <ul className="divide-y">
        {events.map((event) => (
          <li
            key={event.id}
            className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <span className="text-sm text-muted-foreground tabular-nums">
              {calendarEventTime(event, day)}
            </span>
            <EventDetails event={event} />
          </li>
        ))}
      </ul>
    );
  }

  const message = {
    loading: "Carregando compromissos…",
    unconfigured: "Google Calendar não configurado",
    "wrong-address":
      "Abra a Eve no endereço configurado para acessar a agenda do Google",
    disconnected: "Google Calendar não conectado",
    expired: "A conexão com o Google Calendar expirou",
    unavailable: "Não foi possível atualizar os compromissos",
    ready: upcomingFrom
      ? "Sem próximos compromissos hoje"
      : "Sem compromissos neste dia",
  }[calendar.status];

  if (statusDisplay === "panel") {
    switch (calendar.status) {
      case "ready":
        return (
          <Empty className="px-4 py-6 md:p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarDays aria-hidden />
              </EmptyMedia>
              <EmptyTitle className="text-sm text-muted-foreground">
                {message}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        );
      case "loading":
        return (
          <p role="status" className="py-3 text-sm text-muted-foreground">
            {message}
          </p>
        );
      default:
        return (
          <Alert
            variant={
              calendar.status === "unavailable" ? "destructive" : "default"
            }
            role={calendar.status === "unavailable" ? "alert" : "status"}
          >
            <CircleAlert aria-hidden />
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        );
    }
  }

  return (
    <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
      <CalendarDays className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
