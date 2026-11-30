import { useSyncExternalStore } from "react";
import { habitSchema } from "@/lib/habits";
import { librarySchema } from "@/lib/library";
import { deleteLibraryCover, getLibraryCover } from "@/lib/library-covers";
import {
  type Dashboard,
  dashboardSchema,
  type LibraryWrite,
  maxCoverBytes,
} from "@/lib/persistence-contract";

type DashboardState = Dashboard & { status: "loading" | "ready" | "error" };

let state: DashboardState = { habits: [], library: [], status: "loading" };
let pending: Promise<unknown> = Promise.resolve();
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(changes: Partial<DashboardState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => {
    listener();
  });
}

export function useDashboard() {
  return useSyncExternalStore(subscribe, () => state);
}

export async function requestData(path = "", method = "GET", body?: unknown) {
  const response = await fetch(`/api/data${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error("Não foi possível acessar os dados do Eve.");
  return response;
}

export async function encodeCover(blob: Blob): Promise<LibraryWrite["cover"]> {
  if (!/^image\/[a-z0-9.+-]+$/i.test(blob.type))
    throw new Error("Escolha um arquivo de imagem.");
  if (!blob.size || blob.size > maxCoverBytes)
    throw new Error("Escolha uma imagem de até 8 MB.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ type: blob.type, base64: String(reader.result).split(",")[1] });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function legacyStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function importLegacyData() {
  const storage = legacyStorage();
  if (!storage) return;

  const habitsKey = "eve:habits:v1";
  const habits = storage.getItem(habitsKey);
  if (habits !== null) {
    for (const habit of habitSchema.array().parse(JSON.parse(habits))) {
      await requestData("/habits", "POST", habit);
    }
    if (storage.getItem(habitsKey) === habits) storage.removeItem(habitsKey);
  }

  const libraryKey = "eve:library:v1";
  const library = storage.getItem(libraryKey);
  if (library !== null) {
    const items = librarySchema.array().parse(JSON.parse(library));
    for (const item of items) {
      const blob = item.coverId
        ? await getLibraryCover(item.coverId)
        : undefined;
      const cover = blob ? await encodeCover(blob) : undefined;
      await requestData("/library/import", "POST", {
        item: cover ? item : { ...item, coverId: null },
        cover,
      });
    }
    if (storage.getItem(libraryKey) === library) {
      storage.removeItem(libraryKey);
      await Promise.allSettled(
        items.flatMap((item) =>
          item.coverId ? [deleteLibraryCover(item.coverId)] : [],
        ),
      );
    }
  }
}

function enqueue<T>(operation: () => Promise<T>) {
  const result = pending.then(operation);
  pending = result.catch(() => undefined);
  return result;
}

export function loadDashboard() {
  if (loading) return loading;
  loading = enqueue(async () => {
    try {
      await importLegacyData();
      const response = await requestData();
      publish({
        ...dashboardSchema.parse(await response.json()),
        status: "ready",
      });
    } catch {
      publish({ status: "error" });
    }
  }).finally(() => {
    loading = undefined;
  });
  return loading;
}

export async function writeDashboard<K extends keyof Dashboard>(
  key: K,
  operation: () => Promise<Dashboard[K][number] | null>,
  id: string,
) {
  if (state.status !== "ready") await loadDashboard();
  return enqueue(async () => {
    if (state.status !== "ready")
      throw new Error("Não foi possível carregar os dados do Eve.");
    const item = await operation();
    const items: Dashboard[K][number][] = state[key];
    if (item === null)
      publish({ [key]: items.filter((existing) => existing.id !== id) });
    else if (items.some((existing) => existing.id === id)) {
      publish({
        [key]: items.map((existing) => (existing.id === id ? item : existing)),
      });
    } else {
      publish({ [key]: [...items, item] });
    }
    return item;
  });
}
