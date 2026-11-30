import { randomUUID } from "node:crypto";
import {
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { Pool } from "pg";
import {
  type EveConversation,
  type EvePendingAction,
  type EvePendingActionStatus,
  type EveStoredMessage,
  type EveWriteToolName,
  eveChatRetentionDays,
} from "../../../lib/eve-agent-contract";

type ConversationRow = {
  id: string;
  title: string;
  updated_at: Date;
  expires_at: Date;
};

type MessageRow = {
  id: string;
  role: "user" | "assistant" | "system";
  parts: Record<string, unknown>[];
};

type PendingActionRow = {
  id: string;
  conversation_id: string;
  tool_name: EveWriteToolName;
  summary: string;
  payload: Record<string, unknown>;
  status: EvePendingActionStatus;
  created_at: Date;
  expires_at: Date;
};

@Injectable()
export class EveChatRepository implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EveChatRepository.name);
  private readonly pool = new Pool({
    connectionString:
      process.env.EVE_DATABASE_URL ??
      "postgresql://eve:eve-local@127.0.0.1:5434/eve",
    connectionTimeoutMillis: 5_000,
  });

  async onModuleInit() {
    this.pool.on("error", (error) => this.logger.error(error.message));
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS eve_chat_conversations (
        id text PRIMARY KEY,
        title text NOT NULL DEFAULT 'Conversa com a Eve',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL DEFAULT (now() + interval '${eveChatRetentionDays} days')
      );
      CREATE TABLE IF NOT EXISTS eve_chat_messages (
        id text PRIMARY KEY,
        conversation_id text NOT NULL REFERENCES eve_chat_conversations(id) ON DELETE CASCADE,
        position bigint GENERATED ALWAYS AS IDENTITY,
        role text NOT NULL,
        parts jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_eve_chat_messages_conversation
        ON eve_chat_messages (conversation_id, position);
      CREATE TABLE IF NOT EXISTS eve_pending_actions (
        id text PRIMARY KEY,
        conversation_id text NOT NULL REFERENCES eve_chat_conversations(id) ON DELETE CASCADE,
        tool_name text NOT NULL,
        summary text NOT NULL,
        payload jsonb NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes')
      );
    `);
    await this.purgeExpired();
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async purgeExpired() {
    await this.pool.query(
      "DELETE FROM eve_chat_conversations WHERE expires_at <= now()",
    );
  }

  private mapPendingAction(row: PendingActionRow): EvePendingAction {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      toolName: row.tool_name,
      summary: row.summary,
      payload: row.payload,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
    };
  }

  private async loadConversationDetails(
    row: ConversationRow,
  ): Promise<EveConversation> {
    const [{ rows: messageRows }, { rows: actionRows }] = await Promise.all([
      this.pool.query<MessageRow>(
        "SELECT id, role, parts FROM eve_chat_messages WHERE conversation_id = $1 ORDER BY position ASC",
        [row.id],
      ),
      this.pool.query<PendingActionRow>(
        "SELECT id, conversation_id, tool_name, summary, payload, status, created_at, expires_at FROM eve_pending_actions WHERE conversation_id = $1 ORDER BY created_at ASC",
        [row.id],
      ),
    ]);

    return {
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      messages: messageRows.map((message) => ({
        id: message.id,
        role: message.role,
        parts: Array.isArray(message.parts) ? message.parts : [],
      })),
      pendingActions: actionRows.map((action) => this.mapPendingAction(action)),
    };
  }

  async getLatestConversation(): Promise<EveConversation> {
    await this.purgeExpired();
    const { rows } = await this.pool.query<ConversationRow>(
      "SELECT id, title, updated_at, expires_at FROM eve_chat_conversations WHERE expires_at > now() ORDER BY updated_at DESC LIMIT 1",
    );
    if (rows[0]) return this.loadConversationDetails(rows[0]);
    return this.createConversation();
  }

  async createConversation(
    id: string = randomUUID(),
  ): Promise<EveConversation> {
    await this.purgeExpired();
    const { rows } = await this.pool.query<ConversationRow>(
      `INSERT INTO eve_chat_conversations (id, updated_at, expires_at)
       VALUES ($1, now(), now() + interval '${eveChatRetentionDays} days')
       ON CONFLICT (id) DO UPDATE SET
         updated_at = now(),
         expires_at = now() + interval '${eveChatRetentionDays} days'
       RETURNING id, title, updated_at, expires_at`,
      [id],
    );
    return this.loadConversationDetails(rows[0]);
  }

  async saveMessages(conversationId: string, messages: EveStoredMessage[]) {
    await this.purgeExpired();
    await this.pool.query(
      `INSERT INTO eve_chat_conversations (id, updated_at, expires_at)
       VALUES ($1, now(), now() + interval '${eveChatRetentionDays} days')
       ON CONFLICT (id) DO UPDATE SET
         updated_at = now(),
         expires_at = now() + interval '${eveChatRetentionDays} days'`,
      [conversationId],
    );

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "DELETE FROM eve_chat_messages WHERE conversation_id = $1",
        [conversationId],
      );
      for (const message of messages) {
        await client.query(
          "INSERT INTO eve_chat_messages (id, conversation_id, role, parts) VALUES ($1, $2, $3, $4::jsonb)",
          [
            message.id,
            conversationId,
            message.role,
            JSON.stringify(message.parts),
          ],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteConversation(id: string) {
    await this.pool.query("DELETE FROM eve_chat_conversations WHERE id = $1", [
      id,
    ]);
  }

  async createPendingAction(
    conversationId: string,
    toolName: EveWriteToolName,
    summary: string,
    payload: Record<string, unknown>,
  ): Promise<EvePendingAction> {
    await this.createConversation(conversationId);
    const id = randomUUID();
    const { rows } = await this.pool.query<PendingActionRow>(
      `INSERT INTO eve_pending_actions (id, conversation_id, tool_name, summary, payload, status, expires_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, 'pending', now() + interval '15 minutes')
       RETURNING id, conversation_id, tool_name, summary, payload, status, created_at, expires_at`,
      [id, conversationId, toolName, summary, JSON.stringify(payload)],
    );
    return this.mapPendingAction(rows[0]);
  }

  async getPendingAction(id: string): Promise<EvePendingAction> {
    await this.purgeExpired();
    const { rows } = await this.pool.query<PendingActionRow>(
      "SELECT id, conversation_id, tool_name, summary, payload, status, created_at, expires_at FROM eve_pending_actions WHERE id = $1",
      [id],
    );
    if (!rows[0]) throw new NotFoundException("Ação não encontrada.");
    return this.mapPendingAction(rows[0]);
  }

  async updatePendingActionStatus(
    id: string,
    status: Exclude<EvePendingActionStatus, "pending">,
  ): Promise<EvePendingAction> {
    const { rows } = await this.pool.query<PendingActionRow>(
      `UPDATE eve_pending_actions
       SET status = $2
       WHERE id = $1
       RETURNING id, conversation_id, tool_name, summary, payload, status, created_at, expires_at`,
      [id, status],
    );
    if (!rows[0]) throw new NotFoundException("Ação não encontrada.");
    return this.mapPendingAction(rows[0]);
  }
}
