import type { Handle } from "./audio";

interface Current {
  id: string;
  handle: Handle;
}

type Listener = (id?: string) => void;

let current: Current | undefined;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((listener) => listener(current?.id));

export const subscribe = (listener: Listener) => {
  listeners.add(listener);
};

export const active = () => current;

export const stop = () => {
  if (!current) return;
  current.handle.stop();
  current = undefined;
  emit();
};

export const toggle = (id: string, start: (done: () => void) => Handle) => {
  if (current?.id === id) {
    stop();
    return;
  }
  current?.handle.stop();
  const handle = start(() => {
    if (current?.id !== id) return;
    current = undefined;
    emit();
  });
  current = { id, handle };
  emit();
};
