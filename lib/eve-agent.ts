import { useEffect, useState } from "react";
import {
  type EveAuthConnection,
  type EveConversation,
  type EvePendingAction,
  eveAuthConnectionSchema,
  eveConversationSchema,
  evePendingActionSchema,
  eveVoiceTranscribeResponseSchema,
} from "@/lib/eve-agent-contract";

export type EveAuthState = EveAuthConnection | { status: "loading" };

export async function fetchEveAuthConnection(
  signal?: AbortSignal,
): Promise<EveAuthConnection> {
  const response = await fetch("/api/eve/auth/status", {
    cache: "no-store",
    signal,
  });
  if (!response.ok) return { status: "unavailable" };
  return eveAuthConnectionSchema.parse(await response.json());
}

export function useEveAuthConnection(): EveAuthState {
  const [state, setState] = useState<EveAuthState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchEveAuthConnection(controller.signal)
      .then(setState)
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "unavailable" });
      });
    return () => controller.abort();
  }, []);

  return state;
}

export async function loadLatestEveConversation(): Promise<EveConversation> {
  const response = await fetch("/api/eve/conversations/latest", {
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error("Não foi possível carregar a conversa com a Eve.");
  return eveConversationSchema.parse(await response.json());
}

export async function createEveConversation(): Promise<EveConversation> {
  const response = await fetch("/api/eve/conversations", {
    method: "POST",
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error("Não foi possível iniciar uma nova conversa.");
  return eveConversationSchema.parse(await response.json());
}

export async function confirmEveAction(
  actionId: string,
): Promise<EvePendingAction> {
  const response = await fetch(
    `/api/eve/actions/${encodeURIComponent(actionId)}/confirm`,
    {
      method: "POST",
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error("Não foi possível confirmar a ação.");
  return evePendingActionSchema.parse(await response.json());
}

export async function cancelEveAction(
  actionId: string,
): Promise<EvePendingAction> {
  const response = await fetch(
    `/api/eve/actions/${encodeURIComponent(actionId)}/cancel`,
    {
      method: "POST",
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error("Não foi possível cancelar a ação.");
  return evePendingActionSchema.parse(await response.json());
}

export async function transcribeEveVoice(
  audioBase64: string,
  mimeType: string,
): Promise<string> {
  const response = await fetch("/api/eve/voice/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audioBase64, mimeType }),
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(
      payload?.message || "Não foi possível transcrever o áudio.",
    );
  }
  return eveVoiceTranscribeResponseSchema.parse(await response.json()).text;
}
