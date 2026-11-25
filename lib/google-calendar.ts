import { cookies, headers } from "next/headers";
import { z } from "zod";
import { dateKey, shiftDay, timeZone, todayInEve } from "@/lib/dates";
import { calendarConfig, connectionCookie, connectionSchema, readCalendarCookie, refreshCalendarAccess } from "@/lib/google-calendar-oauth";

const eventDate = z.object({
  date: z.iso.date().optional(),
  dateTime: z.iso.datetime({ offset: true }).optional(),
});
const eventsPage = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(z.object({
    id: z.string(),
    summary: z.string().optional(),
    status: z.string().optional(),
    start: eventDate.optional(),
    end: eventDate.optional(),
  })).default([]),
});

type CalendarEvent = { id: string; title: string } & (
  | { kind: "all-day"; start: string; end: string }
  | { kind: "timed"; start: number; end: number }
);

export type CalendarDay =
  | { status: "unconfigured" | "disconnected" | "expired" | "unavailable" }
  | { status: "wrong-address"; agendaUrl: string }
  | { status: "ready"; events: CalendarEvent[] };

function parseEvent(event: z.infer<typeof eventsPage>["items"][number]): CalendarEvent | null {
  if (event.status === "cancelled") return null;
  const details = { id: event.id, title: event.summary?.trim() || "Compromisso sem título" };
  if (event.start?.date && event.end?.date && event.end.date > event.start.date) {
    return { ...details, kind: "all-day", start: event.start.date, end: event.end.date };
  }
  if (!event.start?.dateTime || !event.end?.dateTime) return null;

  const start = Date.parse(event.start.dateTime);
  const end = Date.parse(event.end.dateTime);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? { ...details, kind: "timed", start, end } : null;
}

function fallsOnDay(event: CalendarEvent, day: string) {
  if (event.kind === "all-day") return event.start <= day && day < event.end;
  const firstDay = todayInEve(new Date(event.start));
  const lastDay = todayInEve(new Date(Math.max(event.start, event.end - 1)));
  return firstDay <= day && day <= lastDay;
}

function sortEvents(a: CalendarEvent, b: CalendarEvent) {
  if (a.kind === "all-day" && b.kind === "all-day") return a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "pt-BR");
  if (a.kind === "timed" && b.kind === "timed") return a.start - b.start || a.end - b.end;
  return a.kind === "all-day" ? -1 : 1;
}

async function listEvents(accessToken: string, date: Date) {
  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  // Google filters all-day events by the calendar's time zone. Query a wider
  // window and apply Eve's civil date to timed events after receiving them.
  url.search = new URLSearchParams({
    timeMin: dateKey(shiftDay(date, -1)) + "T00:00:00Z",
    timeMax: dateKey(shiftDay(date, 2)) + "T00:00:00Z",
    timeZone,
    singleEvents: "true",
    fields: "nextPageToken,items(id,summary,status,start,end)",
  }).toString();

  const events: CalendarEvent[] = [];
  const day = dateKey(date);
  const signal = AbortSignal.timeout(8000);
  const pageTokens = new Set<string>();

  while (true) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error("Google Calendar request failed");

    const page = eventsPage.parse(await response.json());
    for (const item of page.items) {
      const event = parseEvent(item);
      if (event && fallsOnDay(event, day)) events.push(event);
    }

    if (!page.nextPageToken) return events.sort(sortEvents);
    if (pageTokens.has(page.nextPageToken)) throw new Error("Google Calendar repeated a page token");
    pageTokens.add(page.nextPageToken);
    url.searchParams.set("pageToken", page.nextPageToken);
  }
}

export async function getCalendarDay(date: Date): Promise<CalendarDay> {
  const config = calendarConfig();
  if (!config) return { status: "unconfigured" };
  if ((await headers()).get("host") !== config.host) {
    return { status: "wrong-address", agendaUrl: new URL("/agenda", config.origin).href };
  }

  const value = (await cookies()).get(connectionCookie)?.value;
  const connection = readCalendarCookie(config, connectionCookie, value, connectionSchema);
  if (!connection) return { status: "disconnected" };

  try {
    const access = await refreshCalendarAccess(config, connection.refreshToken);
    if (access.status !== "ok") return { status: access.status };
    return { status: "ready", events: await listEvents(access.token.access_token, date) };
  } catch {
    return { status: "unavailable" };
  }
}

const clock = new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" });

export function calendarEventTime(event: CalendarEvent, day: string) {
  if (event.kind === "all-day") return "Dia inteiro";
  const startsBeforeDay = todayInEve(new Date(event.start)) < day;
  const endsAfterDay = todayInEve(new Date(event.end)) > day;
  if (startsBeforeDay && endsAfterDay) return "Em andamento";
  if (startsBeforeDay) return `Até ${clock.format(event.end)}`;
  if (endsAfterDay || event.start === event.end) return `Às ${clock.format(event.start)}`;
  return `${clock.format(event.start)}–${clock.format(event.end)}`;
}

export function upcomingCalendarEvents(events: CalendarEvent[], now: Date) {
  return events.filter(event => event.kind === "all-day" || Math.max(event.start + 1, event.end) > now.getTime()).slice(0, 3);
}
