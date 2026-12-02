// Настройки интерфейса и локальные данные оператора (сохраняются между визитами).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ReqKey, Status } from './types';

export type Lang = 'ru' | 'kz';
export type Period = 'all' | 'today' | '7d' | '30d' | 'custom';
export type SortKey = 'new_first' | 'old_first' | 'requisites' | 'status';

export interface QueueFilter {
  status: Status | 'all';
  scheme: string | 'all';
  verdict: 'all' | 'scam' | 'suspicious';
  period: Period;
  from: string; // YYYY-MM-DD для «свой период»
  to: string;
  q: string;
  sort: SortKey;
}

export const DEFAULT_FILTER: QueueFilter = {
  status: 'all', scheme: 'all', verdict: 'all', period: 'all', from: '', to: '', q: '', sort: 'new_first',
};

export interface Evidence {
  kind: ReqKey;
  value: string; // только маска для карт и IBAN
  msgId?: number;
  added: string;
}

interface Prefs {
  lang: Lang;
  theme: 'light' | 'dark';
  lessMotion: boolean | null; // null — как в системе (prefers-reduced-motion)
  presentation: boolean;
  sound: boolean;
  tourSeen: boolean;
  token: string; // только для мобильного приложения (веб — cookie)
  operator: string;
  filter: QueueFilter;
  savedFilters: { name: string; filter: QueueFilter }[];
  evidence: Record<string, Evidence[]>;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
  setFilter: (p: Partial<QueueFilter>) => void;
  addEvidence: (ticketId: number, e: Evidence) => boolean;
  removeEvidence: (ticketId: number, value: string) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set, get) => ({
      lang: 'ru',
      theme: 'light',
      lessMotion: null,
      presentation: false,
      sound: true,
      tourSeen: false,
      token: '',
      operator: '',
      filter: DEFAULT_FILTER,
      savedFilters: [],
      evidence: {},
      set: (p) => set(p),
      setFilter: (p) => set({ filter: { ...get().filter, ...p } }),
      addEvidence: (tid, e) => {
        const list = get().evidence[tid] ?? [];
        if (list.some((x) => x.value === e.value)) return false;
        set({ evidence: { ...get().evidence, [tid]: [...list, e] } });
        return true;
      },
      removeEvidence: (tid, value) =>
        set({ evidence: { ...get().evidence, [tid]: (get().evidence[tid] ?? []).filter((x) => x.value !== value) } }),
    }),
    {
      name: 'tuzaq-prefs',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ set: _s, setFilter: _f, addEvidence: _a, removeEvidence: _r, ...rest }) => rest,
    },
  ),
);

// Состояние сессии, которое не сохраняется: новые заявки (для «пульса»), открытые окна
interface Session {
  freshIds: number[];
  queueIds: number[]; // текущий отфильтрованный порядок очереди — для J/K
  paletteOpen: boolean;
  tourOpen: boolean;
  wizardFor: number | null;
  searchFocusTick: number;
  set: (p: Partial<Omit<Session, 'set'>>) => void;
}
export const useSession = create<Session>()((set) => ({
  freshIds: [],
  queueIds: [],
  paletteOpen: false,
  tourOpen: false,
  wizardFor: null,
  searchFocusTick: 0,
  set: (p) => set(p),
}));
