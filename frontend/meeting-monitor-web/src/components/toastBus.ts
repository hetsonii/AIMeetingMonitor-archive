export type ToastLevel = "info" | "warn" | "error";

export type ToastMsg = {
  id: string;
  text: string;
  level?: ToastLevel;
};

type ToastListener = (message: ToastMsg) => void;

const listeners = new Set<ToastListener>();
let sequence = 0;

export function subscribeToasts(listener: ToastListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type ToastInput = ToastMsg | Omit<ToastMsg, "id">;

export function pushToast(message: ToastInput) {
  const payload: ToastMsg =
    "id" in message && message.id
      ? message
      : { ...message, id: `toast-${Date.now()}-${sequence++}` };
  for (const listener of listeners) {
    listener(payload);
  }
}
