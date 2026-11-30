import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";
import { calendarSettingsPath } from "../../../lib/calendar-contract";

const callbackPath = "/api/google-calendar/callback";
const scope = "https://www.googleapis.com/auth/calendar.events.readonly";
const tokenUrl = "https://oauth2.googleapis.com/token";

export const flowCookie = "__Host-eve-calendar-flow";
export const connectionCookie = "__Host-eve-calendar-connection";
const flowDuration = 10 * 60;
export const flowSchema = z.object({
  state: z.string(),
  verifier: z.string(),
  expires: z.number(),
});
export const connectionSchema = z.object({ refreshToken: z.string().min(1) });

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  scope: z.string().optional(),
});
const errorSchema = z.object({ error: z.string() });

export function calendarConfig() {
  const origin = process.env.EVE_GOOGLE_CALENDAR_ORIGIN;
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  if (!origin || !clientId || !clientSecret) return null;

  const url = URL.parse(origin);
  if (
    !url ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.origin !== origin
  ) {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  return {
    origin,
    host: url.host,
    clientId,
    clientSecret,
    redirectUri: origin + callbackPath,
  };
}

type Config = NonNullable<ReturnType<typeof calendarConfig>>;

function cookieKey(config: Config, name: string) {
  return Buffer.from(
    hkdfSync(
      "sha256",
      config.clientSecret,
      config.clientId,
      name + " " + config.origin,
      32,
    ),
  );
}

export function setCalendarCookie(
  response: Response,
  config: Config,
  name: string,
  value: object,
  maxAge: number,
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cookieKey(config, name), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  const sealed = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
  response.cookie(name, sealed, {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: maxAge * 1000,
  });
}

export function clearCalendarCookie(response: Response, name: string) {
  response.cookie(name, "", {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 0,
  });
}

export function readCalendarCookie<T>(
  config: Config,
  name: string,
  value: string | undefined,
  schema: z.ZodType<T>,
) {
  if (!value) return null;

  try {
    const sealed = Buffer.from(value, "base64url");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      cookieKey(config, name),
      sealed.subarray(0, 12),
    );
    decipher.setAuthTag(sealed.subarray(12, 28));
    const plaintext = Buffer.concat([
      decipher.update(sealed.subarray(28)),
      decipher.final(),
    ]);
    return schema.parse(JSON.parse(plaintext.toString("utf8")));
  } catch {
    return null;
  }
}

export function cookieValue(request: Request, name: string) {
  const prefix = name + "=";
  return request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
}

export function sameOriginConfig(request: Request) {
  const config = calendarConfig();
  return config &&
    request.headers.host === config.host &&
    request.headers.origin === config.origin
    ? config
    : null;
}

function calendarRedirect(response: Response, target: URL) {
  response.set({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  response.redirect(303, target.href);
}

export function calendarSettingsRedirect(
  response: Response,
  config: Config,
  status?: "cancelado" | "falha" | "desconectado" | "falha-revogacao",
) {
  const url = new URL(calendarSettingsPath, config.origin);
  if (status) url.searchParams.set("google", status);
  calendarRedirect(response, url);
}

export function startCalendarAuthorization(response: Response, config: Config) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  setCalendarCookie(
    response,
    config,
    flowCookie,
    { state, verifier, expires: Date.now() + flowDuration * 1000 },
    flowDuration,
  );
  calendarRedirect(response, url);
}

async function requestToken(config: Config, params: Record<string, string>) {
  const response = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      ...params,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    return {
      status:
        errorSchema.safeParse(data).data?.error === "invalid_grant"
          ? "expired"
          : "unavailable",
    } as const;
  }
  return { status: "ok", token: tokenSchema.parse(data) } as const;
}

export async function exchangeCalendarCode(
  config: Config,
  code: string,
  verifier: string,
) {
  const result = await requestToken(config, {
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: config.redirectUri,
  });
  if (result.status !== "ok" || !result.token.scope?.split(" ").includes(scope))
    return null;
  return result.token.refresh_token ?? null;
}

export async function refreshCalendarAccess(
  config: Config,
  refreshToken: string,
) {
  return requestToken(config, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export async function revokeCalendarAccess(refreshToken: string) {
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    body: new URLSearchParams({ token: refreshToken }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  return (
    response.ok ||
    (response.status === 400 &&
      errorSchema.safeParse(await response.json()).data?.error ===
        "invalid_token")
  );
}
