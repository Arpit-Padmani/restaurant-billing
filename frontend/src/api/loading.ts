import { useSyncExternalStore } from "react";

export type ApiLoadingSnapshot = {
  pending: number;
  mutating: number;
  label: string;
};

type Entry = { method: string; isMutation: boolean };

let entries: Entry[] = [];
const listeners = new Set<() => void>();

const methodLabel = (m: string) => {
  switch (m.toUpperCase()) {
    case "POST":
      return "Saving…";
    case "PUT":
    case "PATCH":
      return "Updating…";
    case "DELETE":
      return "Deleting…";
    default:
      return "Loading…";
  }
};

let snapshot: ApiLoadingSnapshot = { pending: 0, mutating: 0, label: "" };

const emit = () => {
  const mutatingEntries = entries.filter(e => e.isMutation);
  const latest = mutatingEntries[mutatingEntries.length - 1] ?? entries[entries.length - 1];
  snapshot = {
    pending: entries.length,
    mutating: mutatingEntries.length,
    label: latest ? methodLabel(latest.method) : "",
  };
  for (const fn of listeners) fn();
};

export function trackApiStart(method = "GET"): () => void {
  const upper = method.toUpperCase();
  const entry: Entry = { method: upper, isMutation: upper !== "GET" && upper !== "HEAD" && upper !== "OPTIONS" };
  entries = [...entries, entry];
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const idx = entries.indexOf(entry);
    if (idx !== -1) {
      entries = [...entries.slice(0, idx), ...entries.slice(idx + 1)];
      emit();
    }
  };
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const getSnapshot = () => snapshot;

export function useApiLoading(): ApiLoadingSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
