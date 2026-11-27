import { useEffect, useState } from "react";
import {
  eveAuthConnectionSchema,
  eveConversationSchema,
  evePendingActionSchema,
  type EveAuthConnection,
  type EveConversation,
  type EvePendingAction,
} from "@/lib/eve-agent-contract";

export type EveAuthState = EveAuthConnection | { status: "loading" };

export async function fetchEveAuthConnection(signal?: AbortSignal): Promise<EveAuthConnection> {
  const response = await fetch("/api/eve/auth/status", { cache: "no-store", signal });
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
  const response = await fetch("/api/eve/conversations/latest", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível carregar a conversa com a Eve.");
  return eveConversationSchema.parse(await response.json());
}

export async function createEveConversation(): Promise<EveConversation> {
  const response = await fetch("/api/eve/conversations", { method: "POST", cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível iniciar uma nova conversa.");
  return eveConversationSchema.parse(await response.json());
}

export async function confirmEveAction(actionId: string): Promise<EvePendingAction> {
  const response = await fetch(`/api/eve/actions/${encodeURIComponent(actionId)}/confirm`, {
    method: "POST",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível confirmar a ação.");
  return evePendingActionSchema.parse(await response.json());
}

export async function cancelEveAction(actionId: string): Promise<EvePendingAction> {
  const response = await fetch(`/api/eve/actions/${encodeURIComponent(actionId)}/cancel`, {
    method: "POST",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível cancelar a ação.");
  return evePendingActionSchema.parse(await response.json());
}
