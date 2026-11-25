"use client";

import { useSyncExternalStore } from "react";
import { librarySchema, type LibraryItem } from "@/lib/library";

const KEY = "eve:library:v1";
const UPDATE = "eve:library:update";
const EMPTY: LibraryItem[] = [];
let lastRaw: string | null | undefined;
let lastItems = EMPTY;

function readLibrary() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== lastRaw) {
      const parsed = librarySchema.array().safeParse(raw ? JSON.parse(raw) : []);
      lastRaw = raw;
      lastItems = parsed.success ? parsed.data : EMPTY;
    }
    return lastItems;
  } catch {
    return EMPTY;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(UPDATE, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(UPDATE, callback);
  };
}

export function useLibrary() {
  return useSyncExternalStore(subscribe, readLibrary, () => EMPTY);
}

export function updateLibrary(update: (items: LibraryItem[]) => LibraryItem[]) {
  const raw = window.localStorage.getItem(KEY);
  const items = librarySchema.array().parse(raw ? JSON.parse(raw) : []);
  window.localStorage.setItem(KEY, JSON.stringify(update(items)));
  window.dispatchEvent(new Event(UPDATE));
}
