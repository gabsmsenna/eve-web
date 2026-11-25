import type { NextRequest } from "next/server";
import {
  agendaRedirect,
  calendarConfig,
  clearCalendarCookie,
  connectionCookie,
  exchangeCalendarCode,
  flowCookie,
  flowSchema,
  readCalendarCookie,
  setCalendarCookie,
} from "@/lib/google-calendar-oauth";

export async function GET(request: NextRequest) {
  const config = calendarConfig();
  if (!config || request.headers.get("host") !== config.host) return new Response(null, { status: 403 });

  const params = request.nextUrl.searchParams;
  const flow = readCalendarCookie(config, flowCookie, request.cookies.get(flowCookie)?.value, flowSchema);
  if (!flow || flow.expires <= Date.now() || flow.state !== params.get("state")) {
    return agendaRedirect(config, "falha");
  }

  const code = params.get("code");
  const error = params.get("error");
  const refreshToken = code && !error
    ? await exchangeCalendarCode(config, code, flow.verifier).catch(() => null)
    : null;

  const response = agendaRedirect(config, refreshToken ? undefined : error === "access_denied" ? "cancelado" : "falha");
  clearCalendarCookie(response, flowCookie);
  if (refreshToken) setCalendarCookie(response, config, connectionCookie, { refreshToken }, 365 * 24 * 60 * 60);
  return response;
}
