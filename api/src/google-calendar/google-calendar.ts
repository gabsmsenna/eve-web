import type { Request } from "express";
import { z } from "zod";
import {
  type CalendarAccessFailure,
  type CalendarConnection,
  type CalendarDay,
  type CalendarEvent,
  calendarEventLink,
} from "../../../lib/calendar-contract";
import { dateKey, shiftDay, timeZone, todayInEve } from "../../../lib/dates";
import {
  calendarConfig,
  connectionCookie,
  connectionSchema,
  cookieValue,
  readCalendarCookie,
  refreshCalendarAccess,
} from "./google-calendar-oauth";

const eventDate = z.object({
  date: z.iso.date().optional(),
  dateTime: z.iso.datetime({ offset: true }).optional(),
});
const eventsPage = z.object({
  nextPageToken: z.string().optional(),
  items: z
    .array(
      z.object({
        id: z.string(),
        summary: z.string().optional(),
        status: z.string().optional(),
        description: z.string().optional(),
        location: z.string().optional(),
        htmlLink: z.string().optional(),
        hangoutLink: z.string().optional(),
        conferenceData: z
          .object({
            entryPoints: z
              .array(z.object({ entryPointType: z.string(), uri: z.string() }))
              .optional(),
          })
          .optional(),
        start: eventDate.optional(),
        end: eventDate.optional(),
      }),
    )
    .default([]),
});

function parseEvent(
  event: z.infer<typeof eventsPage>["items"][number],
): CalendarEvent | null {
  if (event.status === "cancelled") return null;
  const videoEntry = event.conferenceData?.entryPoints?.find(
    (point) => point.entryPointType === "video",
  );
  const details = {
    id: event.id,
    title: event.summary?.trim() || "Compromisso sem título",
    description: event.description?.trim() || undefined,
    location: event.location?.trim() || undefined,
    eventUrl: calendarEventLink.safeParse(event.htmlLink).data,
    videoUrl:
      calendarEventLink.safeParse(videoEntry?.uri).data ??
      calendarEventLink.safeParse(event.hangoutLink).data,
  };
  if (
    event.start?.date &&
    event.end?.date &&
    event.end.date > event.start.date
  ) {
    return {
      ...details,
      kind: "all-day",
      start: event.start.date,
      end: event.end.date,
    };
  }
  if (!event.start?.dateTime || !event.end?.dateTime) return null;

  const start = Date.parse(event.start.dateTime);
  const end = Date.parse(event.end.dateTime);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start
    ? { ...details, kind: "timed", start, end }
    : null;
}

function fallsOnDay(event: CalendarEvent, day: string) {
  if (event.kind === "all-day") return event.start <= day && day < event.end;
  const firstDay = todayInEve(new Date(event.start));
  const lastDay = todayInEve(new Date(Math.max(event.start, event.end - 1)));
  return firstDay <= day && day <= lastDay;
}

function sortEvents(a: CalendarEvent, b: CalendarEvent) {
  if (a.kind === "all-day" && b.kind === "all-day")
    return (
      a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "pt-BR")
    );
  if (a.kind === "timed" && b.kind === "timed")
    return a.start - b.start || a.end - b.end;
  return a.kind === "all-day" ? -1 : 1;
}

async function listEvents(accessToken: string, date: Date) {
  const url = new URL(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
  );
  // Google filters all-day events by the calendar's time zone. Query a wider
  // window and apply Eve's civil date to timed events after receiving them.
  url.search = new URLSearchParams({
    timeMin: dateKey(shiftDay(date, -1)) + "T00:00:00Z",
    timeMax: dateKey(shiftDay(date, 2)) + "T00:00:00Z",
    timeZone,
    singleEvents: "true",
    fields:
      "nextPageToken,items(id,summary,status,start,end,description,location,htmlLink,hangoutLink,conferenceData(entryPoints(entryPointType,uri)))",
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
    if (pageTokens.has(page.nextPageToken))
      throw new Error("Google Calendar repeated a page token");
    pageTokens.add(page.nextPageToken);
    url.searchParams.set("pageToken", page.nextPageToken);
  }
}

async function getCalendarAccess(
  request: Request,
): Promise<
  CalendarAccessFailure | { status: "connected"; accessToken: string }
> {
  const config = calendarConfig();
  if (!config) return { status: "unconfigured" };
  if (request.headers.host !== config.host) {
    return { status: "wrong-address", origin: config.origin };
  }

  const value = cookieValue(request, connectionCookie);
  const connection = readCalendarCookie(
    config,
    connectionCookie,
    value,
    connectionSchema,
  );
  if (!connection) return { status: "disconnected" };

  try {
    const access = await refreshCalendarAccess(config, connection.refreshToken);
    if (access.status !== "ok") return { status: access.status };
    return { status: "connected", accessToken: access.token.access_token };
  } catch {
    return { status: "unavailable" };
  }
}

export async function getCalendarConnection(
  request: Request,
): Promise<CalendarConnection> {
  const access = await getCalendarAccess(request);
  return access.status === "connected" ? { status: "connected" } : access;
}

export async function getCalendarDay(
  request: Request,
  date: Date,
): Promise<CalendarDay> {
  const access = await getCalendarAccess(request);
  if (access.status !== "connected") return access;

  try {
    return {
      status: "ready",
      events: await listEvents(access.accessToken, date),
    };
  } catch {
    return { status: "unavailable" };
  }
}
