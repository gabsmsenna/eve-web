import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
// biome-ignore syntax/correctness/noTypeOnlyImportAttributes: TypeScript needs this attribute to resolve AI SDK ESM types.
import type { UIMessage } from "ai" with { "resolution-mode": "import" };
import type { Request, Response } from "express";
import { z } from "zod";
import { eveVoiceTranscribeRequestSchema } from "../../../lib/eve-agent-contract";
import { LocalDashboardGuard } from "../persistence/dashboard.controller";
import { EveAgentService } from "./eve-agent.service";
import { EveChatRepository } from "./eve-chat.repository";
import { EveVoiceService } from "./eve-voice.service";

const chatBodySchema = z.object({
  id: z.string().min(1).optional(),
  conversationId: z.string().min(1).optional(),
  messages: z.array(z.record(z.string(), z.unknown())).min(1),
});

@Controller("api/eve")
@UseGuards(LocalDashboardGuard)
export class EveAgentController {
  constructor(
    @Inject(EveAgentService) private readonly agentService: EveAgentService,
    @Inject(EveChatRepository)
    private readonly chatRepository: EveChatRepository,
    @Inject(EveVoiceService) private readonly voiceService: EveVoiceService,
  ) {}

  @Get("conversations/latest")
  @Header("Cache-Control", "no-store")
  latestConversation() {
    return this.chatRepository.getLatestConversation();
  }

  @Post("conversations")
  @Header("Cache-Control", "no-store")
  createConversation() {
    return this.chatRepository.createConversation();
  }

  @Delete("conversations/:id")
  @HttpCode(204)
  deleteConversation(@Param("id") id: string) {
    return this.chatRepository.deleteConversation(id);
  }

  @Post("chat")
  async chat(
    @Req() request: Request,
    @Res() response: Response,
    @Body() body: unknown,
  ) {
    const parsed = chatBodySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Mensagem inválida.");

    const conversationId = parsed.data.conversationId ?? parsed.data.id;
    if (!conversationId) throw new BadRequestException("Conversa inválida.");

    await this.agentService.streamChat(
      request,
      response,
      conversationId,
      parsed.data.messages as unknown as UIMessage[],
    );
  }

  @Post("actions/:id/confirm")
  @Header("Cache-Control", "no-store")
  confirmAction(@Param("id") id: string) {
    return this.agentService.executePendingAction(id);
  }

  @Post("actions/:id/cancel")
  @Header("Cache-Control", "no-store")
  cancelAction(@Param("id") id: string) {
    return this.agentService.cancelPendingAction(id);
  }

  @Post("voice/transcribe")
  @Header("Cache-Control", "no-store")
  transcribe(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: unknown,
  ) {
    const parsed = eveVoiceTranscribeRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Áudio inválido.");
    return this.voiceService.transcribe(
      request,
      response,
      parsed.data.audioBase64,
      parsed.data.mimeType,
    );
  }
}
