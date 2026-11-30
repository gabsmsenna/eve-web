import { useEffect, useState } from "react";
import type { Notebook } from "@/lib/studies-contract";

export class StudyRequestError extends Error {
  constructor(
    readonly status: number,
    readonly payload: {
      message?: string;
      current?: import("@/lib/studies-contract").VaultNote;
    },
  ) {
    super(
      payload.message ?? "Não foi possível acessar Estudos. Tente novamente.",
    );
  }
}

export async function requestStudies<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/studies${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new StudyRequestError(
      response.status,
      await response.json().catch(() => ({})),
    );
  }
  return response.json();
}

export function studyError(error: unknown) {
  return error instanceof StudyRequestError
    ? error.message
    : "Não foi possível concluir a ação. Tente novamente.";
}

export function notebookUrl(id: string) {
  return `/estudos?caderno=${encodeURIComponent(id)}`;
}

export function useLastNotebook() {
  const [notebook, setNotebook] = useState<Notebook>();
  useEffect(() => {
    const abort = new AbortController();
    void requestStudies<Notebook[]>(
      "/notebooks",
      "GET",
      undefined,
      abort.signal,
    )
      .then((notebooks) =>
        setNotebook(notebooks.find((entry) => entry.openedAt)),
      )
      .catch(() => undefined);
    return () => abort.abort();
  }, []);
  return notebook;
}
