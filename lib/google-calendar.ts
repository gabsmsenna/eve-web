import { useEffect, useState } from "react";
import type { z } from "zod";
import {
  type CalendarDay,
  type CalendarEvent,
  calendarConnection,
  calendarDay,
} from "@/lib/calendar-contract";
import { timeZone, todayInEve } from "@/lib/dates";

export type CalendarDayView = CalendarDay | { status: "loading" };

function useCalendarRequest<T>(path: string, schema: z.ZodType<T>) {
  const [result, setResult] = useState<{
    path: string;
    data: T | { status: "unavailable" };
  }>();

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(18000),
    ]);

    async function load() {
      try {
        const response = await fetch(path, { cache: "no-store", signal });
        if (!response.ok) throw new Error("Calendar request failed");
        const data = schema.parse(await response.json());
        if (!controller.signal.aborted) setResult({ path, data });
      } catch {
        if (!controller.signal.aborted)
          setResult({ path, data: { status: "unavailable" } });
      }
    }

    void load();
    return () => controller.abort();
  }, [path, schema]);

  return result?.path === path ? result.data : ({ status: "loading" } as const);
}

export function useCalendarConnection() {
  return useCalendarRequest(
    "/api/google-calendar/connection",
    calendarConnection,
  );
}

export function useCalendarDay(day: string): CalendarDayView {
  return useCalendarRequest(
    `/api/google-calendar/events?date=${encodeURIComponent(day)}`,
    calendarDay,
  );
}

const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone,
  hour: "2-digit",
  minute: "2-digit",
});

export function calendarEventTime(event: CalendarEvent, day: string) {
  if (event.kind === "all-day") return "Dia inteiro";
  const startsBeforeDay = todayInEve(new Date(event.start)) < day;
  const endsAfterDay = todayInEve(new Date(event.end)) > day;
  if (startsBeforeDay && endsAfterDay) return "Em andamento";
  if (startsBeforeDay) return `Até ${clock.format(event.end)}`;
  if (endsAfterDay || event.start === event.end)
    return `Às ${clock.format(event.start)}`;
  return `${clock.format(event.start)}–${clock.format(event.end)}`;
}

export function upcomingCalendarEvents(events: CalendarEvent[], now: Date) {
  return events
    .filter(
      (event) =>
        event.kind === "all-day" ||
        Math.max(event.start + 1, event.end) > now.getTime(),
    )
    .slice(0, 3);
}
