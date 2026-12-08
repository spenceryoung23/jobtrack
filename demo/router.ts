import { useSyncExternalStore } from "react";

// In-memory router for the hosted single-file demo (the artifact viewer
// doesn't allow path or query-string URLs, so routes live in page state).
let current = "/";
const listeners = new Set<() => void>();

export function navigate(to: string) {
  if (to === current) return;
  current = to;
  window.scrollTo(0, 0);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useLocation(): string {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
