import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";
import {
  type EveAuthConnection,
  eveSettingsPath,
} from "../../../lib/eve-agent-contract";

const callbackPath = "/api/eve/auth/callback";
const issuer = "https://auth.openai.com";
const authorizeUrl = `${issuer}/api/accounts/authorize`;
const tokenUrl = `${issuer}/api/accounts/oauth/token`;
const jwksUrl = new URL(`${issuer}/.well-known/jwks.json`);
const resourceUrl = "https://api.openai.com/v1";
const scopes =
  "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";

export const eveFlowCookie = "__Host-eve-chatgpt-flow";
export const eveConnectionCookie = "__Host-eve-chatgpt-connection";
const flowDurationSeconds = 10 * 60;
const connectionDurationSeconds = 30 * 24 * 60 * 60;

export const eveFlowSchema = z.object({
  state: z.string(),
  verifier: z.string(),
  nonce: z.string(),
  expires: z.number(),
});

export const eveConnectionCookieSchema = z.object({
  clientId: z.string().min(1).optional(),
  refreshToken: z.string().min(1),
  accessToken: z.string().min(1).optional(),
  accessTokenExpiresAt: z.number().optional(),
  email: z.string().optional(),
  name: z.string().optional(),
});

type EveConnectionData = z.infer<typeof eveConnectionCookieSchema>;

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number().optional(),
  id_token: z.string().min(1).optional(),
  scope: z.string().optional(),
});

const errorResponseSchema = z.object({
  error: z.string(),
});

type JoseModule = typeof import("jose", { with: {
  "resolution-mode": "import",
}});
let cachedJwks: ReturnType<JoseModule["createRemoteJWKSet"]> | undefined;

async function getJwks() {
  const jose = await import("jose");
  cachedJwks ??= jose.createRemoteJWKSet(jwksUrl);
  return { jose, jwks: cachedJwks };
}

function stableHostUrn(seed: string) {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function chatGptConfig() {
  const origin =
    process.env.EVE_CHATGPT_ORIGIN ?? process.env.EVE_GOOGLE_CALENDAR_ORIGIN;
  const cookieSecret = process.env.EVE_CHATGPT_COOKIE_SECRET;
  const clientId = process.env.EVE_CHATGPT_CLIENT_ID || "dynamic_agent_client";
  if (!origin || !cookieSecret) return null;

  const url = URL.parse(origin);
  if (
    !url ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.origin !== origin
  ) {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const hostId =
    process.env.EVE_CHATGPT_HOST_ID ||
    stableHostUrn(`eve-host:${cookieSecret}:${origin}`);

  return {
    origin,
    host: url.host,
    clientId,
    cookieSecret,
    hostId,
    redirectUri: origin + callbackPath,
  };
}

type Config = NonNullable<ReturnType<typeof chatGptConfig>>;

function cookieKey(config: Config, name: string) {
  return Buffer.from(
    hkdfSync(
      "sha256",
      config.cookieSecret,
      config.clientId,
      `${name} ${config.origin}`,
      32,
    ),
  );
}

export function setEveCookie(
  response: Response,
  config: Config,
  name: string,
  value: object,
  maxAgeSeconds: number,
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
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearEveCookie(response: Response, name: string) {
  response.cookie(name, "", {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 0,
  });
}

export function readEveCookie<T>(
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

export function readCookieValue(request: Request, name: string) {
  const prefix = `${name}=`;
  return request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
}

export function sameOriginChatGptConfig(request: Request) {
  const config = chatGptConfig();
  return config &&
    request.headers.host === config.host &&
    request.headers.origin === config.origin
    ? config
    : null;
}

function redirectNoStore(response: Response, target: URL) {
  response.set({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  response.redirect(303, target.href);
}

export function chatGptSettingsRedirect(
  response: Response,
  config: Config,
  status?: "conectado" | "cancelado" | "falha" | "desconectado",
) {
  const url = new URL(eveSettingsPath, config.origin);
  if (status) url.searchParams.set("chatgpt", status);
  redirectNoStore(response, url);
}

export function startChatGptAuthorization(response: Response, config: Config) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const nonce = randomBytes(24).toString("base64url");
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: scopes,
    resource: resourceUrl,
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });

  if (config.clientId === "dynamic_agent_client") {
    params.set("agent_name_hint", "Eve");
    params.set("ext_agent_host_id", config.hostId);
  }

  const url = new URL(authorizeUrl);
  url.search = params.toString();

  setEveCookie(
    response,
    config,
    eveFlowCookie,
    {
      state,
      verifier,
      nonce,
      expires: Date.now() + flowDurationSeconds * 1000,
    },
    flowDurationSeconds,
  );
  redirectNoStore(response, url);
}

async function requestToken(clientId: string, params: Record<string, string>) {
  const body = new URLSearchParams({
    client_id: clientId,
    ...params,
  });
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    return {
      status:
        errorResponseSchema.safeParse(data).data?.error === "invalid_grant"
          ? "expired"
          : "unavailable",
    } as const;
  }
  return { status: "ok", token: tokenResponseSchema.parse(data) } as const;
}

async function verifyIdToken(
  idToken: string | undefined,
  expectedNonce: string | undefined,
) {
  if (!idToken) return {};
  const { jose, jwks } = await getJwks();
  const { payload } = await jose.jwtVerify(idToken, jwks, { issuer });
  if (
    expectedNonce &&
    typeof payload.nonce === "string" &&
    payload.nonce !== expectedNonce
  ) {
    throw new Error("Nonce inválido no id_token.");
  }
  return {
    email: typeof payload.email === "string" ? payload.email : undefined,
    name: typeof payload.name === "string" ? payload.name : undefined,
  };
}

export async function exchangeChatGptCode(
  config: Config,
  code: string,
  verifier: string,
  nonce: string,
  issuedClientId?: string,
): Promise<EveConnectionData | null> {
  const effectiveClientId = issuedClientId?.trim() || config.clientId;
  const result = await requestToken(effectiveClientId, {
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: config.redirectUri,
    resource: resourceUrl,
  });
  if (result.status !== "ok" || !result.token.refresh_token) return null;

  const claims = await verifyIdToken(result.token.id_token, nonce);
  const expiresIn = result.token.expires_in ?? 3600;
  return {
    clientId: effectiveClientId,
    refreshToken: result.token.refresh_token,
    accessToken: result.token.access_token,
    accessTokenExpiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
    email: claims.email,
    name: claims.name,
  };
}

export function persistChatGptConnection(
  response: Response,
  config: Config,
  connection: EveConnectionData,
) {
  setEveCookie(
    response,
    config,
    eveConnectionCookie,
    connection,
    connectionDurationSeconds,
  );
}

export async function getChatGptAccess(
  request: Request,
  response?: Response,
): Promise<
  | Exclude<EveAuthConnection, { status: "connected" }>
  | {
      status: "connected";
      accessToken: string;
      account?: { email?: string; name?: string };
    }
> {
  const config = chatGptConfig();
  if (!config) {
    if (process.env.OPENAI_API_KEY) {
      return { status: "connected", accessToken: process.env.OPENAI_API_KEY };
    }
    return { status: "unconfigured" };
  }
  if (request.headers.host !== config.host) {
    return { status: "wrong-address", origin: config.origin };
  }

  const raw = readCookieValue(request, eveConnectionCookie);
  const connection = readEveCookie(
    config,
    eveConnectionCookie,
    raw,
    eveConnectionCookieSchema,
  );
  if (!connection) return { status: "disconnected" };

  if (
    connection.accessToken &&
    connection.accessTokenExpiresAt &&
    connection.accessTokenExpiresAt > Date.now()
  ) {
    return {
      status: "connected",
      accessToken: connection.accessToken,
      account:
        connection.email || connection.name
          ? { email: connection.email, name: connection.name }
          : undefined,
    };
  }

  try {
    const effectiveClientId = connection.clientId || config.clientId;
    const refreshed = await requestToken(effectiveClientId, {
      grant_type: "refresh_token",
      refresh_token: connection.refreshToken,
      resource: resourceUrl,
    });
    if (refreshed.status !== "ok") return { status: refreshed.status };

    const expiresIn = refreshed.token.expires_in ?? 3600;
    const updated: EveConnectionData = {
      clientId: effectiveClientId,
      refreshToken: refreshed.token.refresh_token ?? connection.refreshToken,
      accessToken: refreshed.token.access_token,
      accessTokenExpiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
      email: connection.email,
      name: connection.name,
    };
    if (response) persistChatGptConnection(response, config, updated);
    return {
      status: "connected",
      accessToken: refreshed.token.access_token,
      account:
        updated.email || updated.name
          ? { email: updated.email, name: updated.name }
          : undefined,
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function getChatGptConnection(
  request: Request,
  response?: Response,
): Promise<EveAuthConnection> {
  const access = await getChatGptAccess(request, response);
  return access.status === "connected"
    ? { status: "connected", account: access.account }
    : access;
}
