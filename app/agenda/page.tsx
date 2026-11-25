import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CalendarEvents } from "@/components/calendar-events";
import { Button } from "@/components/ui/button";
import { WeekStrip } from "@/components/week-strip";
import { dateKey, formatDate, parseDate, shiftDay, todayInEve } from "@/lib/dates";
import { getCalendarDay } from "@/lib/google-calendar";

export const metadata = { title: "Agenda" };

const notices = {
  cancelado: "A conexão com o Google Calendar foi cancelada.",
  falha: "Não foi possível concluir a conexão. Tente novamente.",
  desconectado: "Google Calendar desconectado.",
  "falha-revogacao": "A conexão foi removida da Eve. Para revogar o acesso, revise as permissões da sua Conta Google.",
};

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ data?: string | string[]; google?: string | string[] }> }) {
  await connection();
  const { data, google } = await searchParams;
  const today = todayInEve();
  const selected = (typeof data === "string" ? parseDate(data) : null) ?? new Date(today + "T12:00:00Z");
  const calendar = await getCalendarDay(selected);
  const notice = typeof google === "string" && Object.hasOwn(notices, google) ? notices[google as keyof typeof notices] : null;
  const canConnect = calendar.status === "disconnected" || calendar.status === "expired";
  const canDisconnect = calendar.status === "ready" || calendar.status === "unavailable" || calendar.status === "expired";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[2rem] font-semibold tracking-tight">Agenda</h1>
        <p className="mt-1 text-sm text-muted-foreground">Consulte o dia e navegue pela semana.</p>
      </header>
      <section className="rounded-xl border bg-card p-6" aria-labelledby="google-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="google-title" className="font-semibold">Google Calendar</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {calendar.status === "unconfigured"
                ? "Preencha as variáveis do Google Calendar no .env.local e reinicie a Eve."
                : calendar.status === "wrong-address"
                  ? `Este OAuth está configurado para ${new URL(calendar.agendaUrl).origin}.`
                  : "Acesso de leitura ao calendário principal da sua conta Google."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {calendar.status === "wrong-address" && (
              <Button asChild><a href={calendar.agendaUrl}>Abrir endereço configurado</a></Button>
            )}
            {canConnect && (
              <form action="/api/google-calendar/connect" method="post">
                <Button type="submit">{calendar.status === "expired" ? "Reconectar Google Calendar" : "Conectar Google Calendar"}</Button>
              </form>
            )}
            {canDisconnect && (
              <form action="/api/google-calendar/disconnect" method="post">
                <Button type="submit" variant="outline">Desconectar Google Calendar</Button>
              </form>
            )}
          </div>
        </div>
        {notice && <p role="status" className="mt-4 text-sm">{notice}</p>}
      </section>
      <section className="rounded-xl border bg-card p-4 sm:p-6" aria-labelledby="week-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 id="week-title" className="font-semibold first-letter:uppercase">{formatDate(selected, { month: "long", year: "numeric" })}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" asChild><Link href={`/agenda?data=${dateKey(shiftDay(selected, -7))}`} aria-label="Semana anterior"><ChevronLeft aria-hidden /></Link></Button>
            <Button variant="outline" asChild><Link href={`/agenda?data=${today}`}>Hoje</Link></Button>
            <Button variant="outline" size="icon" asChild><Link href={`/agenda?data=${dateKey(shiftDay(selected, 7))}`} aria-label="Próxima semana"><ChevronRight aria-hidden /></Link></Button>
          </div>
        </div>
        <WeekStrip selected={selected} today={today} />
      </section>
      <section className="rounded-xl border bg-card p-6" aria-labelledby="day-title">
        <h2 id="day-title" className="mb-2 text-lg font-semibold first-letter:uppercase">{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <CalendarEvents calendar={calendar} day={dateKey(selected)} />
      </section>
    </div>
  );
}
