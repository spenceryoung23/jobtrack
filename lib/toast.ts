export type ToastKind = "ok" | "error";
type Listener = (msg: string, kind: ToastKind) => void;
const listeners = new Set<Listener>();
/** Short message at the top of the screen. Use kind "error" for failures. */
export function toast(msg: string, kind: ToastKind = "ok") {
  listeners.forEach((l) => l(msg, kind));
}
export function onToast(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
