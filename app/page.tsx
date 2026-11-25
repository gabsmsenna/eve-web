import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { CalendarEvents } from "@/components/calendar-events";
import { EveNote, TodayLibrary } from "@/components/today-library";
import { WeekStrip } from "@/components/week-strip";
import { formatDate, todayInEve } from "@/lib/dates";
import { getCalendarDay } from "@/lib/google-calendar";

export default async function TodayPage() {
  await connection();
  const now = new Date();
  const today = todayInEve(now);
  const date = new Date(today + "T12:00:00Z");
  const calendar = await getCalendarDay(date);

  return (
    <div className="space-y-7">
      <header className="eve-banner flex min-h-[210px] items-end rounded-xl px-6 py-8 text-[#edf3fc] sm:min-h-[264px] sm:px-9 sm:py-9">
        <div>
          <h1 className="text-5xl font-semibold tracking-tight">Hoje</h1>
          <p className="mt-3 text-sm font-medium text-[#d1e3f2] first-letter:uppercase sm:text-base">
            {formatDate(date, { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section aria-labelledby="agenda-heading" className="min-w-0 rounded-xl border bg-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="agenda-heading" className="text-lg font-semibold tracking-tight">Minha agenda</h2>
            <Link href="/agenda" className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-accent-foreground hover:underline">
              Ver agenda <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>
          <WeekStrip selected={date} today={today} />
          <div className="mt-4 border-t pt-1">
            <CalendarEvents calendar={calendar} day={today} upcomingFrom={now} />
          </div>
        </section>
        <TodayLibrary />
      </div>

      <EveNote />
    </div>
  );
}
