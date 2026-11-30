import { z } from "zod";

export const calendarSettingsPath = "/configuracoes";

export const calendarEventLink = z.url({ protocol: /^https$/ });
const eventDetails = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  location: z.string().optional(),
  eventUrl: calendarEventLink.optional(),
  videoUrl: calendarEventLink.optional(),
});
const calendarEvent = z.discriminatedUnion("kind", [
  eventDetails.extend({
    kind: z.literal("all-day"),
    start: z.iso.date(),
    end: z.iso.date(),
  }),
  eventDetails.extend({
    kind: z.literal("timed"),
    start: z.number(),
    end: z.number(),
  }),
]);
const failure = z.object({
  status: z.enum(["unconfigured", "disconnected", "expired", "unavailable"]),
});
const wrongAddress = z.object({
  status: z.literal("wrong-address"),
  origin: z.url(),
});

export const calendarConnection = z.union([
  failure,
  wrongAddress,
  z.object({ status: z.literal("connected") }),
]);
export const calendarDay = z.union([
  failure,
  wrongAddress,
  z.object({ status: z.literal("ready"), events: z.array(calendarEvent) }),
]);

export type CalendarEvent = z.infer<typeof calendarEvent>;
export type CalendarAccessFailure =
  | z.infer<typeof failure>
  | z.infer<typeof wrongAddress>;
export type CalendarConnection = z.infer<typeof calendarConnection>;
export type CalendarDay = z.infer<typeof calendarDay>;
