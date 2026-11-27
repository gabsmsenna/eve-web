import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { eveVoiceMaxBytes } from "../../../lib/eve-agent-contract";
import { getChatGptAccess } from "./eve-auth";

const execFileAsync = promisify(execFile);
const defaultOpenAiSttModel = process.env.EVE_VOICE_STT_MODEL || "gpt-4o-mini-transcribe";

const transcriptionSchema = z.object({
  text: z.string(),
});

const extensionByMime: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

function resolveWhisperBinary() {
  if (process.env.EVE_WHISPER_CLI_PATH) return process.env.EVE_WHISPER_CLI_PATH;
  const localBin = join(homedir(), ".local", "bin", "whisper-cli");
  return existsSync(localBin) ? localBin : "whisper-cli";
}

function resolveWhisperModel() {
  if (process.env.EVE_WHISPER_MODEL_PATH) return process.env.EVE_WHISPER_MODEL_PATH;
  const candidates = [
    join(homedir(), ".local", "share", "eve", "ggml-large-v3-turbo-q5_0.bin"),
    join(homedir(), ".local", "share", "eve", "ggml-base.bin"),
  ];
  return candidates.find(candidate => existsSync(candidate)) ?? null;
}

@Injectable()
export class EveVoiceService {
  private readonly logger = new Logger(EveVoiceService.name);

  private async transcribeWithLocalWhisper(bytes: Buffer, ext: string): Promise<{ text: string }> {
    const modelPath = resolveWhisperModel();
    if (!modelPath) {
      throw new ServiceUnavailableException(
        "Modelo local do Whisper não encontrado. Defina EVE_WHISPER_MODEL_PATH no .env.local.",
      );
    }

    const whisperBin = resolveWhisperBinary();
    const workDir = await mkdtemp(join(tmpdir(), "eve-voice-"));
    const inputPath = join(workDir, `input.${ext}`);
    const wavPath = join(workDir, "audio.wav");

    try {
      await writeFile(inputPath, bytes);
      await execFileAsync(
        "ffmpeg",
        ["-y", "-loglevel", "error", "-i", inputPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath],
        { timeout: 15_000 },
      );

      const { stdout } = await execFileAsync(
        whisperBin,
        ["-m", modelPath, "-l", "pt", "-nt", "-np", "-f", wavPath],
        { timeout: 60_000, maxBuffer: 2 * 1024 * 1024 },
      );

      const cleaned = stdout
        .replace(/\[BLANK_AUDIO\]/gi, "")
        .replace(/\s+/g, " ")
        .trim();
      return { text: cleaned };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Falha na transcrição local com whisper-cli: ${message.slice(0, 300)}`);
      throw new BadGatewayException("Não foi possível transcrever o áudio localmente.");
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  private async transcribeWithOpenAi(token: string, bytes: Buffer, baseMime: string, ext: string): Promise<{ text: string }> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(bytes)], { type: baseMime }), `voice.${ext}`);
    form.append("model", defaultOpenAiSttModel);
    form.append("language", "pt");

    const apiResponse = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });

    if (!apiResponse.ok) {
      const detail = await apiResponse.text().catch(() => "");
      this.logger.warn(`Falha na transcrição OpenAI (${apiResponse.status}): ${detail.slice(0, 300)}`);
      throw new BadGatewayException(
        apiResponse.status === 401 || apiResponse.status === 403
          ? "Seu token atual não tem permissão para transcrição de áudio na OpenAI."
          : "Não foi possível transcrever o áudio agora. Tente novamente.",
      );
    }

    const parsed = transcriptionSchema.safeParse(await apiResponse.json());
    if (!parsed.success) {
      throw new BadGatewayException("Resposta inesperada do serviço de transcrição.");
    }
    return { text: parsed.data.text.trim() };
  }

  async transcribe(
    request: Request,
    response: Response,
    audioBase64: string,
    mimeType: string,
  ): Promise<{ text: string }> {
    const access = await getChatGptAccess(request, response);
    if (access.status !== "connected") {
      throw new UnauthorizedException("Conecte sua conta ChatGPT em Configurações para usar comandos de voz.");
    }

    const bytes = Buffer.from(audioBase64, "base64");
    if (bytes.length === 0 || bytes.length > eveVoiceMaxBytes) {
      throw new BadRequestException("O áudio deve ter até 5 MB.");
    }

    if (process.env.EVE_AGENT_PROVIDER === "mock") {
      return { text: "Quais são meus hábitos?" };
    }

    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    const ext = extensionByMime[baseMime] ?? "webm";

    if (process.env.EVE_VOICE_STT_PROVIDER === "openai") {
      const token = process.env.OPENAI_API_KEY || access.accessToken;
      return this.transcribeWithOpenAi(token, bytes, baseMime, ext);
    }

    return this.transcribeWithLocalWhisper(bytes, ext);
  }
}
