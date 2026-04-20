import type { StageEvent } from "./types";

type Listener = (event: StageEvent) => void;

const buffers = new Map<string, StageEvent[]>();
const listeners = new Map<string, Set<Listener>>();
const closed = new Set<string>();

export function emit(searchId: string, event: StageEvent) {
  const buf = buffers.get(searchId) ?? [];
  buf.push(event);
  buffers.set(searchId, buf);

  const subs = listeners.get(searchId);
  if (subs) {
    for (const fn of subs) {
      try {
        fn(event);
      } catch {
        // listener errors should not break the pipeline
      }
    }
  }

  if (event.stage === "done" || event.stage === "error") {
    closed.add(searchId);
  }
}

export function subscribe(
  searchId: string,
  listener: Listener,
): { history: StageEvent[]; closed: boolean; unsubscribe: () => void } {
  const subs = listeners.get(searchId) ?? new Set<Listener>();
  subs.add(listener);
  listeners.set(searchId, subs);

  return {
    history: [...(buffers.get(searchId) ?? [])],
    closed: closed.has(searchId),
    unsubscribe: () => {
      subs.delete(listener);
      if (subs.size === 0) listeners.delete(searchId);
    },
  };
}

export function isClosed(searchId: string): boolean {
  return closed.has(searchId);
}

export function clear(searchId: string) {
  buffers.delete(searchId);
  listeners.delete(searchId);
  closed.delete(searchId);
}
