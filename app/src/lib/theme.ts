// Визуальный язык: строгая госстилистика (белый фон, глубокий синий, акцентный голубой).
// Госсимволы РК, эмблема МВД и логотип GOV.KZ не используются — знак «Тұзақ» свой.
import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { usePrefs } from './store';
import type { ReqKey, Status } from './types';

const light = {
  mode: 'light' as 'light' | 'dark',
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F8FC',
  surfaceSunk: '#EBF0F7',
  border: '#DCE3EE',
  borderStrong: '#B9C6D9',
  text: '#0F1B2D',
  textMuted: '#4A5A72',
  textFaint: '#5C6B81',
  primary: '#0B3A78',
  primaryHover: '#0A3169',
  onPrimary: '#FFFFFF',
  header: '#0B2F63',
  headerStrip: '#08234A',
  onHeader: '#FFFFFF',
  onHeaderMuted: '#BFD0EA',
  accent: '#1767C4',
  accentSoft: '#E6F0FC',
  focus: '#2F8FEA',
  danger: '#B3261E',
  dangerSoft: '#FCEBEA',
  success: '#1B6E3C',
  successSoft: '#E5F4EA',
  warning: '#8A4B00',
  warningSoft: '#FFF3DF',
  neutralSoft: '#EDF0F4',
  agentBubble: '#E6F0FC',
  peerBubble: '#FFFFFF',
  overlay: 'rgba(8, 20, 40, 0.48)',
  shadow: 'rgba(11, 47, 99, 0.10)',
  series: '#257DE0',
  grid: '#E3E8F0',
  funnel: ['#84B9F3', '#338CED', '#1B64BE', '#0E3D7E'],
  graph: ['#257DE0', '#F47230', '#00B894', '#F2A600', '#EE7FAC', '#008A17', '#6A4CE2'],
};

const dark: typeof light = {
  ...light,
  mode: 'dark',
  bg: '#0A1120',
  surface: '#111B2E',
  surfaceAlt: '#16223A',
  surfaceSunk: '#0D1628',
  border: '#24324D',
  borderStrong: '#34476A',
  text: '#E7EDF7',
  textMuted: '#A9B7CC',
  textFaint: '#8494AD',
  primary: '#2D6BCB',
  primaryHover: '#255DB4',
  onPrimary: '#FFFFFF',
  header: '#0C1A36',
  headerStrip: '#081227',
  onHeader: '#E7EDF7',
  onHeaderMuted: '#9FB2D2',
  accent: '#7DB6FF',
  accentSoft: '#15294A',
  focus: '#7DB6FF',
  danger: '#FF8A80',
  dangerSoft: '#3A1A1C',
  success: '#6FD49A',
  successSoft: '#12301F',
  warning: '#FFC266',
  warningSoft: '#33260F',
  neutralSoft: '#1B2740',
  agentBubble: '#15294A',
  peerBubble: '#16223A',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.35)',
  series: '#338CED',
  grid: '#22304A',
  funnel: ['#1757AC', '#1B64BE', '#338CED', '#84B9F3'],
  graph: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B', '#0AAC23', '#9887EF'],
};

export type Theme = typeof light;
export const themes = { light, dark };

export function useTheme(): Theme {
  const mode = usePrefs((s) => s.theme);
  return mode === 'dark' ? dark : light;
}

export function statusColor(t: Theme, s: Status) {
  return {
    new: { fg: t.accent, bg: t.accentSoft, icon: 'sparkles-outline' as const },
    in_work: { fg: t.warning, bg: t.warningSoft, icon: 'radio-outline' as const },
    done: { fg: t.success, bg: t.successSoft, icon: 'checkmark-done-outline' as const },
    rejected: { fg: t.textMuted, bg: t.neutralSoft, icon: 'close-circle-outline' as const },
  }[s];
}

export function verdictColor(t: Theme, v: string) {
  return v === 'scam'
    ? { fg: t.danger, bg: t.dangerSoft, icon: 'warning-outline' as const }
    : { fg: t.warning, bg: t.warningSoft, icon: 'alert-circle-outline' as const };
}

export const REQ_ICON: Record<ReqKey, string> = {
  cards: 'card-outline',
  phones: 'call-outline',
  ibans: 'business-outline',
  domains: 'globe-outline',
  usernames: 'at-outline',
  tme: 'paper-plane-outline',
};

// Цвета типов в графе подобраны валидатором палитры (dataviz): у узлов одной формы — ΔE ≥ 12 и при
// протанопии/дейтеранопии. Различие ещё и формой (REQ_SHAPE) и иконкой — не только цветом.
const REQ_HUE: Record<ReqKey, number> = { cards: 1, ibans: 2, phones: 4, domains: 3, usernames: 6, tme: 5 };
// слоты t.graph: 0 синий, 1 оранжевый, 2 бирюзовый, 3 жёлтый, 4 розовый, 5 зелёный, 6 фиолетовый

export type NodeShape = 'circle' | 'square' | 'diamond';
export const REQ_SHAPE: Record<ReqKey | 'case', NodeShape> = {
  case: 'circle', cards: 'square', ibans: 'square', phones: 'circle', domains: 'circle', usernames: 'diamond', tme: 'diamond',
};

export function reqColor(t: Theme, k: ReqKey | 'case') {
  // узел «дело» — тёмнее/светлее слота 1, чтобы номер внутри читался (контраст ≥ 4.5)
  if (k === 'case') return t.mode === 'light' ? '#1B64BE' : '#7DB6FF';
  return t.graph[REQ_HUE[k]] ?? t.series;
}

// ---------- адаптивность ----------
export type Breakpoint = 'phone' | 'tablet' | 'desktop';
export function useBreakpoint(): Breakpoint {
  const { width } = useWindowDimensions();
  if (width >= 1280) return 'desktop';
  if (width >= 768) return 'tablet';
  return 'phone';
}

// ---------- движение ----------
function systemReducedMotion(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** true — анимации разрешены (учитывает переключатель «меньше анимации» и настройку системы). */
export function useMotion(): boolean {
  const pref = usePrefs((s) => s.lessMotion);
  const [sys, setSys] = useState(systemReducedMotion);
  useEffect(() => {
    if (Platform.OS !== 'web' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const h = () => setSys(mq.matches);
    mq.addEventListener?.('change', h);
    return () => mq.removeEventListener?.('change', h);
  }, []);
  return !(pref ?? sys);
}

/** Масштаб текста: «режим показа» для проектора. */
export function useScale(): number {
  return usePrefs((s) => (s.presentation ? 1.22 : 1));
}

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const radius = { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 };
