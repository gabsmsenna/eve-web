import type { NextRequest } from "next/server";
import {
  agendaRedirect,
  clearCalendarCookie,
  connectionCookie,
  connectionSchema,
  flowCookie,
  readCalendarCookie,
  revokeCalendarAccess,
  sameOriginConfig,
} from "@/lib/google-calendar-oauth";

export async function POST(request: NextRequest) {
  const config = sameOriginConfig(request);
  if (!config) return new Response(null, { status: 403 });

  const connection = readCalendarCookie(config, connectionCookie, request.cookies.get(connectionCookie)?.value, connectionSchema);
  const revoked = !connection || await revokeCalendarAccess(connection.refreshToken).catch(() => false);

  const response = agendaRedirect(config, revoked ? "desconectado" : "falha-revogacao");
  clearCalendarCookie(response, connectionCookie);
  clearCalendarCookie(response, flowCookie);
  return response;
}
