import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { calendarSettingsPath } from "@/lib/calendar-contract";
import { useEveAuthConnection } from "@/lib/eve-agent";
import { eveSettingsPath } from "@/lib/eve-agent-contract";
import { useCalendarConnection } from "@/lib/google-calendar";

const googleNotices = {
  cancelado: "A conexão com o Google Calendar foi cancelada.",
  falha: "Não foi possível concluir a conexão. Tente novamente.",
  desconectado: "Google Calendar desconectado.",
  "falha-revogacao":
    "A conexão foi removida da Eve. Para revogar o acesso, revise as permissões da sua Conta Google.",
};

const chatGptNotices = {
  conectado: "Conta ChatGPT conectada ao agente Eve.",
  cancelado: "A conexão com o ChatGPT foi cancelada.",
  falha: "Não foi possível concluir o login com o ChatGPT. Tente novamente.",
  desconectado: "ChatGPT desconectado.",
};

const connectionLabels = {
  loading: "Verificando a conexão…",
  connected: "Conectado",
  disconnected: "Desconectado",
  expired: "A autorização expirou.",
  unavailable: "Não foi possível verificar a conexão.",
  unconfigured: "Preencha as variáveis no .env.local e reinicie a Eve.",
};

export default function SettingsPage() {
  const [searchParams] = useSearchParams();
  const [google, ...otherGoogleNotices] = searchParams.getAll("google");
  const [chatgpt, ...otherChatGptNotices] = searchParams.getAll("chatgpt");
  const calendar = useCalendarConnection();
  const eveAuth = useEveAuthConnection();

  const googleNotice =
    google &&
    otherGoogleNotices.length === 0 &&
    Object.hasOwn(googleNotices, google)
      ? googleNotices[google as keyof typeof googleNotices]
      : null;
  const chatGptNotice =
    chatgpt &&
    otherChatGptNotices.length === 0 &&
    Object.hasOwn(chatGptNotices, chatgpt)
      ? chatGptNotices[chatgpt as keyof typeof chatGptNotices]
      : null;

  const canConnectGoogle =
    calendar.status === "disconnected" || calendar.status === "expired";
  const canDisconnectGoogle =
    calendar.status === "connected" ||
    calendar.status === "unavailable" ||
    calendar.status === "expired";

  const canConnectChatGpt =
    eveAuth.status === "disconnected" || eveAuth.status === "expired";
  const canDisconnectChatGpt =
    eveAuth.status === "connected" ||
    eveAuth.status === "unavailable" ||
    eveAuth.status === "expired";

  return (
    <div className="max-w-3xl space-y-8">
      <title>Configurações · Eve</title>
      <h1 className="text-[2rem] font-semibold tracking-tight">
        Configurações
      </h1>
      <section aria-labelledby="integrations-title" className="space-y-4">
        <h2
          id="integrations-title"
          className="text-lg font-semibold tracking-tight"
        >
          Integrações
        </h2>

        <div className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h3 className="font-semibold">Google Calendar</h3>
              <p className="text-sm text-muted-foreground">
                Acesso de leitura ao calendário principal da sua conta Google.
              </p>
              {!(
                google === "desconectado" &&
                calendar.status === "disconnected" &&
                googleNotice
              ) && (
                <p className="text-sm font-medium">
                  {calendar.status === "wrong-address"
                    ? `A conexão está configurada para ${calendar.origin}.`
                    : calendar.status === "unconfigured"
                      ? "Preencha as variáveis do Google Calendar no .env.local e reinicie a Eve."
                      : connectionLabels[calendar.status]}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {calendar.status === "wrong-address" && (
                <Button asChild>
                  <a href={new URL(calendarSettingsPath, calendar.origin).href}>
                    Abrir endereço configurado
                  </a>
                </Button>
              )}
              {canConnectGoogle && (
                <form action="/api/google-calendar/connect" method="post">
                  <Button type="submit">
                    {calendar.status === "expired"
                      ? "Reconectar Google Calendar"
                      : "Conectar Google Calendar"}
                  </Button>
                </form>
              )}
              {canDisconnectGoogle && (
                <form action="/api/google-calendar/disconnect" method="post">
                  <Button type="submit" variant="outline">
                    Desconectar Google Calendar
                  </Button>
                </form>
              )}
            </div>
          </div>
          {googleNotice && (
            <p role="status" className="mt-4 border-t pt-4 text-sm">
              {googleNotice}
            </p>
          )}
        </div>

        <div className="rounded-xl border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h3 className="font-semibold">ChatGPT (agente Eve)</h3>
              <p className="text-sm text-muted-foreground">
                Login OAuth com sua conta ChatGPT para conversar com a Eve
                usando os dados do painel.
              </p>
              {!(
                chatgpt === "desconectado" &&
                eveAuth.status === "disconnected" &&
                chatGptNotice
              ) && (
                <p className="text-sm font-medium">
                  {eveAuth.status === "wrong-address"
                    ? `A conexão está configurada para ${eveAuth.origin}.`
                    : eveAuth.status === "connected" && eveAuth.account?.email
                      ? `Conectado (${eveAuth.account.email})`
                      : eveAuth.status === "unconfigured"
                        ? "Preencha EVE_CHATGPT_ORIGIN e EVE_CHATGPT_COOKIE_SECRET no .env.local e reinicie a Eve."
                        : connectionLabels[eveAuth.status]}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {eveAuth.status === "wrong-address" && (
                <Button asChild>
                  <a href={new URL(eveSettingsPath, eveAuth.origin).href}>
                    Abrir endereço configurado
                  </a>
                </Button>
              )}
              {canConnectChatGpt && (
                <form action="/api/eve/auth/connect" method="post">
                  <Button type="submit">
                    {eveAuth.status === "expired"
                      ? "Reconectar ChatGPT"
                      : "Conectar ChatGPT"}
                  </Button>
                </form>
              )}
              {canDisconnectChatGpt && (
                <form action="/api/eve/auth/disconnect" method="post">
                  <Button type="submit" variant="outline">
                    Desconectar ChatGPT
                  </Button>
                </form>
              )}
            </div>
          </div>
          {chatGptNotice && (
            <p role="status" className="mt-4 border-t pt-4 text-sm">
              {chatGptNotice}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
