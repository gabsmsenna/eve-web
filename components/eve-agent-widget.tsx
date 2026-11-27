import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, type UIMessage } from "ai";
import {
  Check,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import { Link } from "react-router";
import { EvePet, type EvePetState } from "@/components/eve-pet";
import { Button } from "@/components/ui/button";
import { loadDashboard } from "@/lib/dashboard-store";
import {
  cancelEveAction,
  confirmEveAction,
  createEveConversation,
  loadLatestEveConversation,
  useEveAuthConnection,
} from "@/lib/eve-agent";
import {
  type EvePendingAction,
  evePendingActionSchema,
  eveSettingsPath,
} from "@/lib/eve-agent-contract";
import { useEveVoice } from "@/lib/use-eve-voice";

const toolLabels: Record<string, string> = {
  consultar_resumo_hoje: "Consultando resumo de hoje…",
  consultar_agenda: "Consultando agenda…",
  consultar_habitos: "Consultando hábitos…",
  consultar_biblioteca: "Consultando biblioteca…",
  propor_marcar_habito: "Preparando atualização de hábito…",
  propor_atualizar_progresso_leitura: "Preparando atualização de leitura…",
  propor_adicionar_nota_leitura: "Preparando nota de leitura…",
  propor_criar_item_biblioteca: "Preparando item da biblioteca…",
};

function extractProposedAction(output: unknown): EvePendingAction | null {
  if (!output || typeof output !== "object" || !("action" in output))
    return null;
  const parsed = evePendingActionSchema.safeParse(
    (output as { action: unknown }).action,
  );
  return parsed.success ? parsed.data : null;
}

function getToolNameFromPart(part: {
  type: string;
  toolName?: string;
}): string {
  if (typeof part.toolName === "string") return part.toolName;
  if (part.type.startsWith("tool-")) return part.type.slice(5);
  return part.type;
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function EveAgentWidget() {
  const auth = useEveAuthConnection();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [conversationId, setConversationId] = useState<string>("");
  const [conversationLoaded, setConversationLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [actionsById, setActionsById] = useState<
    Record<string, EvePendingAction>
  >({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/eve/chat",
        body: () => ({ conversationId: conversationIdRef.current }),
      }),
    [],
  );

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
    error,
    clearError,
  } = useChat({
    transport,
  });

  async function ensureConversationId() {
    if (conversationIdRef.current) return conversationIdRef.current;
    const created = await createEveConversation();
    conversationIdRef.current = created.id;
    setConversationId(created.id);
    setConversationLoaded(true);
    return created.id;
  }

  async function submitMessageText(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || status === "submitted" || status === "streaming") return;
    clearError();
    setActionError(null);
    await ensureConversationId();
    await sendMessage({ text: trimmed });
  }

  const voice = useEveVoice({
    onTranscript: async (transcript) => {
      await submitMessageText(transcript);
    },
  });

  useEffect(() => {
    if (!open || conversationLoaded) return;
    let active = true;
    loadLatestEveConversation()
      .then((conversation) => {
        if (!active) return;
        setConversationId(conversation.id);
        setMessages(conversation.messages as unknown as UIMessage[]);
        const map: Record<string, EvePendingAction> = {};
        for (const action of conversation.pendingActions)
          map[action.id] = action;
        setActionsById(map);
        setConversationLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setConversationLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [conversationLoaded, open, setMessages]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && auth.status === "connected") {
      inputRef.current?.focus();
    }
  }, [auth.status, open]);

  useEffect(() => {
    if (!open || (messages.length === 0 && status === "ready")) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, status]);

  const hasPendingConfirmation = useMemo(() => {
    const inlinePending = messages.some((message) =>
      message.parts?.some((part) => {
        if (!isToolUIPart(part) || part.state !== "output-available")
          return false;
        const proposed = extractProposedAction(part.output);
        if (!proposed) return false;
        const current = actionsById[proposed.id] ?? proposed;
        return current.status === "pending";
      }),
    );
    return inlinePending;
  }, [actionsById, messages]);

  const hasActiveToolCall = useMemo(() => {
    const last = messages[messages.length - 1];
    if (last?.role !== "assistant") return false;
    return Boolean(
      last.parts?.some(
        (part) =>
          isToolUIPart(part) &&
          (part.state === "input-streaming" ||
            part.state === "input-available"),
      ),
    );
  }, [messages]);

  const petState: EvePetState = useMemo(() => {
    if (error || actionError || voice.voiceError) return "failed";
    if (celebrating) return "jumping";
    if (hasActiveToolCall) return "review";
    if (
      status === "submitted" ||
      status === "streaming" ||
      voice.recordingStatus === "transcribing"
    ) {
      return "running";
    }
    if (
      voice.recordingStatus === "recording" ||
      hasPendingConfirmation ||
      (open && auth.status !== "connected" && auth.status !== "loading")
    ) {
      return "waiting";
    }
    if (hovered) return "waving";
    return "idle";
  }, [
    actionError,
    auth.status,
    celebrating,
    error,
    hasActiveToolCall,
    hasPendingConfirmation,
    hovered,
    open,
    status,
    voice.recordingStatus,
    voice.voiceError,
  ]);

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || status === "submitted" || status === "streaming") return;
    voice.clearVoiceError();
    setInput("");
    await submitMessageText(trimmed);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  }

  async function handleNewConversation() {
    clearError();
    setActionError(null);
    try {
      const created = await createEveConversation();
      setConversationId(created.id);
      setMessages([]);
      setActionsById({});
      setConversationLoaded(true);
    } catch {
      setActionError("Não foi possível iniciar uma nova conversa.");
    }
  }

  async function handleConfirm(action: EvePendingAction) {
    setBusyActionId(action.id);
    setActionError(null);
    try {
      const updated = await confirmEveAction(action.id);
      setActionsById((prev) => ({ ...prev, [updated.id]: updated }));
      await loadDashboard();
      setCelebrating(true);
      window.setTimeout(() => setCelebrating(false), 1400);
    } catch {
      setActionError("Não foi possível confirmar a ação.");
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleCancel(action: EvePendingAction) {
    setBusyActionId(action.id);
    setActionError(null);
    try {
      const updated = await cancelEveAction(action.id);
      setActionsById((prev) => ({ ...prev, [updated.id]: updated }));
    } catch {
      setActionError("Não foi possível cancelar a ação.");
    } finally {
      setBusyActionId(null);
    }
  }

  const isBusy = status === "submitted" || status === "streaming";

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <section
          id="eve-agent-dialog"
          role="dialog"
          aria-modal="false"
          aria-label="Conversa com a Eve"
          className="pointer-events-auto flex h-[min(34rem,calc(100vh-8.5rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-card text-foreground shadow-xl"
        >
          <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-muted">
                <img
                  src="/eve.png"
                  width={36}
                  height={59}
                  className="absolute top-0 -left-0.5 h-auto w-9 max-w-none"
                  alt=""
                />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold leading-tight">
                  Eve
                </h2>
                <p className="truncate text-xs text-muted-foreground">
                  {auth.status === "connected"
                    ? "Conectada ao ChatGPT"
                    : "Assistente do painel"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {auth.status === "connected" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Nova conversa"
                  title="Nova conversa"
                  onClick={() => void handleNewConversation()}
                  className="size-8"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Fechar conversa"
                title="Fechar"
                onClick={() => setOpen(false)}
                className="size-8"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </header>

          {auth.status !== "connected" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-muted-foreground">
                {auth.status === "loading"
                  ? "Verificando conexão com o ChatGPT…"
                  : "Conecte sua conta ChatGPT em Configurações para conversar com a Eve usando seus dados do painel."}
              </p>
              {auth.status !== "loading" && (
                <Button asChild>
                  <Link to={eveSettingsPath} onClick={() => setOpen(false)}>
                    Abrir Configurações
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
                {messages.length === 0 && (
                  <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                    Oi! Posso consultar sua agenda, hábitos, estudos e leituras
                    — e também propor atualizações com sua confirmação.
                  </p>
                )}

                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex flex-col gap-1.5 ${message.role === "user" ? "items-end" : "items-start"}`}
                  >
                    {message.parts?.map((part) => {
                      if (part.type === "text" && part.text.trim()) {
                        return (
                          <div
                            key={`${message.id}-text`}
                            className={`max-w-[88%] rounded-xl px-3 py-2 leading-relaxed ${
                              message.role === "user"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {message.role === "user" ? (
                              <p className="whitespace-pre-wrap">{part.text}</p>
                            ) : (
                              <div className="prose prose-sm max-w-none dark:prose-invert [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1">
                                <ReactMarkdown>{part.text}</ReactMarkdown>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isToolUIPart(part)) {
                        const toolName = getToolNameFromPart(
                          part as { type: string; toolName?: string },
                        );
                        if (
                          part.state === "input-streaming" ||
                          part.state === "input-available"
                        ) {
                          return (
                            <div
                              key={`${message.id}-tool-${part.toolCallId}`}
                              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground"
                            >
                              <Loader2
                                className="size-3 animate-spin"
                                aria-hidden="true"
                              />
                              <span>
                                {toolLabels[toolName] ?? "Consultando dados…"}
                              </span>
                            </div>
                          );
                        }

                        if (part.state === "output-available") {
                          const proposed = extractProposedAction(part.output);
                          if (!proposed) return null;
                          const current = actionsById[proposed.id] ?? proposed;
                          const actionBusy = busyActionId === current.id;

                          return (
                            <div
                              key={`${message.id}-action-${current.id}`}
                              className="w-full max-w-[92%] rounded-lg border bg-background p-3 text-xs shadow-xs"
                            >
                              <p className="font-medium text-foreground">
                                {current.summary}
                              </p>
                              {current.status === "pending" ? (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  <Button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => void handleConfirm(current)}
                                    className="h-7 px-2.5 text-xs"
                                  >
                                    Confirmar
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={actionBusy}
                                    onClick={() => void handleCancel(current)}
                                    className="h-7 px-2.5 text-xs"
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              ) : (
                                <p className="mt-2 inline-flex items-center gap-1 font-medium text-muted-foreground">
                                  {current.status === "confirmed" ? (
                                    <>
                                      <Check
                                        className="size-3.5 text-primary"
                                        aria-hidden="true"
                                      />
                                      Ação confirmada
                                    </>
                                  ) : (
                                    "Ação cancelada"
                                  )}
                                </p>
                              )}
                            </div>
                          );
                        }
                      }

                      return null;
                    })}
                  </div>
                ))}

                {(error || actionError || voice.voiceError) && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {voice.voiceError ??
                      actionError ??
                      "Não foi possível responder agora. Tente novamente."}
                  </p>
                )}
                <div ref={scrollEndRef} />
              </div>

              <form
                onSubmit={(event) => void handleSubmit(event)}
                className="border-t bg-background/60 p-3"
              >
                {voice.recordingStatus === "recording" ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-primary/40 bg-accent/40 px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <span
                        className="size-2 animate-pulse rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      Gravando… {formatDuration(voice.elapsedSeconds)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={voice.cancelRecording}
                        className="h-7 px-2.5 text-xs"
                      >
                        Cancelar gravação
                      </Button>
                      <Button
                        type="button"
                        onClick={voice.stopRecording}
                        className="h-7 px-2.5 text-xs"
                      >
                        Enviar áudio
                      </Button>
                    </div>
                  </div>
                ) : voice.recordingStatus === "transcribing" ? (
                  <div className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Transcrevendo áudio…</span>
                  </div>
                ) : (
                  <div className="flex items-end gap-2">
                    <textarea
                      ref={inputRef}
                      rows={1}
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={handleKeyDown}
                      aria-label="Mensagem para a Eve"
                      placeholder="Pergunte sobre sua agenda, hábitos ou leituras…"
                      className="max-h-24 min-h-9 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Falar com a Eve"
                      title="Falar com a Eve"
                      disabled={isBusy}
                      onClick={() => void voice.startRecording()}
                      className="size-9 shrink-0"
                    >
                      <Mic className="size-4" aria-hidden="true" />
                    </Button>
                    {isBusy ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label="Parar resposta"
                        onClick={stop}
                        className="size-9 shrink-0"
                      >
                        <Square className="size-4" aria-hidden="true" />
                      </Button>
                    ) : (
                      <Button
                        type="submit"
                        size="icon"
                        aria-label="Enviar"
                        disabled={!input.trim()}
                        className="size-9 shrink-0"
                      >
                        <Send className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                )}
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        aria-label={
          open ? "Fechar conversa com a Eve" : "Abrir conversa com a Eve"
        }
        aria-expanded={open}
        aria-controls="eve-agent-dialog"
        onClick={() => setOpen((current) => !current)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="pointer-events-auto group relative rounded-2xl p-1 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <EvePet state={petState} />
      </button>
    </div>
  );
}
