// Тосты и окно подтверждения — глобально, без привязки к экрану.
import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error' | 'ticket';
export interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
  action?: { label: string; onPress: () => void };
}

interface ConfirmState {
  text: string;
  ok?: string;
  danger?: boolean;
  resolve: (v: boolean) => void;
}

interface FeedbackStore {
  toasts: ToastItem[];
  confirm: ConfirmState | null;
  push: (t: Omit<ToastItem, 'id'>) => void;
  dismiss: (id: number) => void;
}

let seq = 1;
export const useFeedback = create<FeedbackStore>()((set, get) => ({
  toasts: [],
  confirm: null,
  push: (t) => {
    const id = seq++;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    setTimeout(() => get().dismiss(id), t.kind === 'ticket' ? 8000 : 4000);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
}));

export function toast(text: string, kind: ToastKind = 'info', action?: ToastItem['action']) {
  useFeedback.getState().push({ text, kind, action });
}

export function confirmDialog(text: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    useFeedback.setState({
      confirm: {
        text,
        ...opts,
        resolve: (v) => {
          useFeedback.setState({ confirm: null });
          resolve(v);
        },
      },
    });
  });
}
