import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { useCalendarConnection } from "@/lib/google-calendar";
import { calendarSettingsPath } from "@/lib/calendar-contract";

const notices = {
  cancelado: "A conexão com o Google Calendar foi cancelada.",
  falha: "Não foi possível concluir a conexão. Tente novamente.",
  desconectado: "Google Calendar desconectado.",
  "falha-revogacao": "A conexão foi removida da Eve. Para revogar o acesso, revise as permissões da sua Conta Google.",
};

const connectionLabels = {
  loading: "Verificando a conexão…",
  connected: "Conectado",
  disconnected: "Desconectado",
  expired: "A autorização expirou.",
  unavailable: "Não foi possível verificar a conexão.",
  unconfigured: "Preencha as variáveis do Google Calendar no .env.local e reinicie a Eve.",
};

export default function SettingsPage() {
  const [searchParams] = useSearchParams();
  const [google, ...otherNotices] = searchParams.getAll("google");
  const calendar = useCalendarConnection();
  const notice = google && otherNotices.length === 0 && Object.hasOwn(notices, google) ? notices[google as keyof typeof notices] : null;
  const canConnect = calendar.status === "disconnected" || calendar.status === "expired";
  const canDisconnect = calendar.status === "connected" || calendar.status === "unavailable" || calendar.status === "expired";

  return (
    <div className="max-w-3xl space-y-8">
      <title>Configurações · Eve</title>
      <h1 className="text-[2rem] font-semibold tracking-tight">Configurações</h1>
      <section aria-labelledby="integrations-title" className="space-y-3">
        <h2 id="integrations-title" className="text-lg font-semibold tracking-tight">Integrações</h2>
        <div className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h3 className="font-semibold">Google Calendar</h3>
              <p className="text-sm text-muted-foreground">Acesso de leitura ao calendário principal da sua conta Google.</p>
              {!(google === "desconectado" && calendar.status === "disconnected" && notice) && (
                <p className="text-sm font-medium">
                  {calendar.status === "wrong-address"
                    ? `A conexão está configurada para ${calendar.origin}.`
                    : connectionLabels[calendar.status]}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {calendar.status === "wrong-address" && (
                <Button asChild><a href={new URL(calendarSettingsPath, calendar.origin).href}>Abrir endereço configurado</a></Button>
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
          {notice && <p role="status" className="mt-4 border-t pt-4 text-sm">{notice}</p>}
        </div>
      </section>
    </div>
  );
}
