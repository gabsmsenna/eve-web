import { z } from "zod";

export const eveSettingsPath = "/configuracoes";
export const eveChatRetentionDays = 7;

const eveAuthFailure = z.object({
  status: z.enum(["unconfigured", "disconnected", "expired", "unavailable"]),
});

const eveAuthWrongAddress = z.object({
  status: z.literal("wrong-address"),
  origin: z.url(),
});

const eveAuthConnected = z.object({
  status: z.literal("connected"),
  account: z.object({
    email: z.string().optional(),
    name: z.string().optional(),
  }).optional(),
});

export const eveAuthConnectionSchema = z.union([
  eveAuthFailure,
  eveAuthWrongAddress,
  eveAuthConnected,
]);

export type EveAuthConnection = z.infer<typeof eveAuthConnectionSchema>;

export const eveWriteToolNames = [
  "propor_marcar_habito",
  "propor_atualizar_progresso_leitura",
  "propor_adicionar_nota_leitura",
  "propor_criar_item_biblioteca",
] as const;

export type EveWriteToolName = (typeof eveWriteToolNames)[number];

export const evePendingActionStatusSchema = z.enum(["pending", "confirmed", "cancelled"]);
export type EvePendingActionStatus = z.infer<typeof evePendingActionStatusSchema>;

export const evePendingActionSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  toolName: z.enum(eveWriteToolNames),
  summary: z.string(),
  payload: z.record(z.string(), z.unknown()),
  status: evePendingActionStatusSchema,
  createdAt: z.string(),
  expiresAt: z.string(),
});

export type EvePendingAction = z.infer<typeof evePendingActionSchema>;

export const eveStoredMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant", "system"]),
  parts: z.array(z.record(z.string(), z.unknown())),
});

export type EveStoredMessage = z.infer<typeof eveStoredMessageSchema>;

export const eveConversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string(),
  expiresAt: z.string(),
  messages: z.array(eveStoredMessageSchema),
  pendingActions: z.array(evePendingActionSchema),
});

export type EveConversation = z.infer<typeof eveConversationSchema>;
