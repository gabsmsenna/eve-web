import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { EveAgentController } from "./eve-agent/eve-agent.controller";
import { EveAgentService } from "./eve-agent/eve-agent.service";
import { EveAuthController } from "./eve-agent/eve-auth.controller";
import { EveChatRepository } from "./eve-agent/eve-chat.repository";
import { EveVoiceService } from "./eve-agent/eve-voice.service";
import { GoogleCalendarController } from "./google-calendar/google-calendar.controller";
import {
  DashboardController,
  LocalDashboardGuard,
} from "./persistence/dashboard.controller";
import { DashboardRepository } from "./persistence/dashboard.repository";
import { StudiesController } from "./studies/studies.controller";
import { StudyVault } from "./studies/study-vault.service";

@Module({
  controllers: [
    GoogleCalendarController,
    DashboardController,
    StudiesController,
    EveAuthController,
    EveAgentController,
  ],
  providers: [
    DashboardRepository,
    LocalDashboardGuard,
    StudyVault,
    EveChatRepository,
    EveAgentService,
    EveVoiceService,
  ],
})
class AppModule {}

async function bootstrap() {
  const port = Number(process.env.EVE_API_PORT ?? "3002");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("EVE_API_PORT deve ser uma porta entre 1 e 65535.");
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable("x-powered-by");
  app.useBodyParser("json", { limit: "12mb" });
  app.enableShutdownHooks();
  await app.listen(port, "127.0.0.1");
}

void bootstrap();
