import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { GoogleCalendarController } from "./google-calendar/google-calendar.controller";

@Module({ controllers: [GoogleCalendarController] })
class AppModule {}

async function bootstrap() {
  const port = Number(process.env.EVE_API_PORT ?? "3002");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("EVE_API_PORT deve ser uma porta entre 1 e 65535.");
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  await app.listen(port, "127.0.0.1");
}

void bootstrap();
