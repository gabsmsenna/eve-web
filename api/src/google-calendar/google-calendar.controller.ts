import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { parseDate } from "../../../lib/dates";
import { getCalendarConnection, getCalendarDay } from "./google-calendar";
import {
  calendarConfig,
  calendarSettingsRedirect,
  clearCalendarCookie,
  connectionCookie,
  connectionSchema,
  cookieValue,
  exchangeCalendarCode,
  flowCookie,
  flowSchema,
  readCalendarCookie,
  revokeCalendarAccess,
  sameOriginConfig,
  setCalendarCookie,
  startCalendarAuthorization,
} from "./google-calendar-oauth";

@Controller("api/google-calendar")
export class GoogleCalendarController {
  @Get("connection")
  @Header("Cache-Control", "no-store")
  connection(@Req() request: Request) {
    return getCalendarConnection(request);
  }

  @Get("events")
  @Header("Cache-Control", "no-store")
  events(@Req() request: Request, @Query("date") date: unknown) {
    const day = typeof date === "string" ? parseDate(date) : null;
    if (!day)
      throw new BadRequestException(
        "Informe uma data válida no formato AAAA-MM-DD.",
      );
    return getCalendarDay(request, day);
  }

  @Post("connect")
  connect(@Req() request: Request, @Res() response: Response) {
    const config = sameOriginConfig(request);
    if (!config) {
      response.status(403).end();
      return;
    }
    startCalendarAuthorization(response, config);
  }

  @Get("callback")
  async callback(@Req() request: Request, @Res() response: Response) {
    const config = calendarConfig();
    if (!config || request.headers.host !== config.host) {
      response.status(403).end();
      return;
    }

    const params = new URL(request.originalUrl, config.origin).searchParams;
    const flow = readCalendarCookie(
      config,
      flowCookie,
      cookieValue(request, flowCookie),
      flowSchema,
    );
    if (
      !flow ||
      flow.expires <= Date.now() ||
      flow.state !== params.get("state")
    ) {
      calendarSettingsRedirect(response, config, "falha");
      return;
    }

    const code = params.get("code");
    const error = params.get("error");
    const refreshToken =
      code && !error
        ? await exchangeCalendarCode(config, code, flow.verifier).catch(
            () => null,
          )
        : null;

    clearCalendarCookie(response, flowCookie);
    if (refreshToken)
      setCalendarCookie(
        response,
        config,
        connectionCookie,
        { refreshToken },
        365 * 24 * 60 * 60,
      );
    const status = refreshToken
      ? undefined
      : error === "access_denied"
        ? "cancelado"
        : "falha";
    calendarSettingsRedirect(response, config, status);
  }

  @Post("disconnect")
  async disconnect(@Req() request: Request, @Res() response: Response) {
    const config = sameOriginConfig(request);
    if (!config) {
      response.status(403).end();
      return;
    }

    const connection = readCalendarCookie(
      config,
      connectionCookie,
      cookieValue(request, connectionCookie),
      connectionSchema,
    );
    const revoked =
      !connection ||
      (await revokeCalendarAccess(connection.refreshToken).catch(() => false));

    clearCalendarCookie(response, connectionCookie);
    clearCalendarCookie(response, flowCookie);
    calendarSettingsRedirect(
      response,
      config,
      revoked ? "desconectado" : "falha-revogacao",
    );
  }
}
