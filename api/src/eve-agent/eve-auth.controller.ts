import { Controller, Get, Header, Post, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import {
  chatGptConfig,
  chatGptSettingsRedirect,
  clearEveCookie,
  eveConnectionCookie,
  eveFlowCookie,
  eveFlowSchema,
  exchangeChatGptCode,
  getChatGptConnection,
  persistChatGptConnection,
  readCookieValue,
  readEveCookie,
  sameOriginChatGptConfig,
  startChatGptAuthorization,
} from "./eve-auth";

@Controller("api/eve/auth")
export class EveAuthController {
  @Get("status")
  @Header("Cache-Control", "no-store")
  status(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return getChatGptConnection(request, response);
  }

  @Post("connect")
  connect(@Req() request: Request, @Res() response: Response) {
    const config = sameOriginChatGptConfig(request);
    if (!config) {
      response.status(403).end();
      return;
    }
    startChatGptAuthorization(response, config);
  }

  @Get("callback")
  async callback(
    @Req() request: Request,
    @Res() response: Response,
    @Query("code") code?: string,
    @Query("state") state?: string,
    @Query("client_id") issuedClientId?: string,
    @Query("error") error?: string,
  ) {
    const config = chatGptConfig();
    if (!config || request.headers.host !== config.host) {
      response.status(403).end();
      return;
    }

    const flow = readEveCookie(
      config,
      eveFlowCookie,
      readCookieValue(request, eveFlowCookie),
      eveFlowSchema,
    );
    clearEveCookie(response, eveFlowCookie);

    if (error === "access_denied") {
      chatGptSettingsRedirect(response, config, "cancelado");
      return;
    }
    if (
      error ||
      !code ||
      !state ||
      !flow ||
      flow.state !== state ||
      flow.expires <= Date.now()
    ) {
      chatGptSettingsRedirect(response, config, "falha");
      return;
    }

    try {
      const connection = await exchangeChatGptCode(
        config,
        code,
        flow.verifier,
        flow.nonce,
        issuedClientId,
      );
      if (!connection) {
        chatGptSettingsRedirect(response, config, "falha");
        return;
      }
      persistChatGptConnection(response, config, connection);
      chatGptSettingsRedirect(response, config, "conectado");
    } catch {
      chatGptSettingsRedirect(response, config, "falha");
    }
  }

  @Post("disconnect")
  disconnect(@Req() request: Request, @Res() response: Response) {
    const config = sameOriginChatGptConfig(request);
    if (!config) {
      response.status(403).end();
      return;
    }
    clearEveCookie(response, eveConnectionCookie);
    clearEveCookie(response, eveFlowCookie);
    chatGptSettingsRedirect(response, config, "desconectado");
  }
}
