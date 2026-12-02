import i18n from './i18n';
import type { Lang } from './store';

// подписи месяцев и «N мин назад» — из словаря i18n (ru/kz), язык передаётся явно
const tl = (lang: Lang, key: string, opts: Record<string, unknown> = {}) => i18n.t(key, { lng: lang, ...opts });
const months = (lang: Lang) => tl(lang, 'fmt.months').split(',');

const pad = (n: number) => String(n).padStart(2, '0');

export function parseTs(ts: string): Date {
  // бэкенд отдаёт локальное время без зоны: 2026-12-02T09:33:50
  const [d, t = '00:00:00'] = ts.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm, ss] = t.split(':').map(Number);
  return new Date(y, m - 1, day, hh || 0, mm || 0, ss || 0);
}

export function fmtTime(ts: string) {
  const d = parseTs(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtDate(ts: string, lang: Lang) {
  const d = parseTs(ts);
  return `${d.getDate()} ${months(lang)[d.getMonth()]}`;
}

export function fmtDateTime(ts: string, lang: Lang) {
  return `${fmtDate(ts, lang)}, ${fmtTime(ts)}`;
}

export function fmtFull(ts: string) {
  const d = parseTs(ts);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtDayShort(day: string, lang: Lang) {
  // day — YYYY-MM-DD
  return fmtDate(day + 'T00:00:00', lang);
}

export function isoDay(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function relative(ts: string, now: Date, lang: Lang) {
  const s = Math.max(0, Math.round((now.getTime() - parseTs(ts).getTime()) / 1000));
  if (s < 60) return tl(lang, 'fmt.justNow');
  const m = Math.round(s / 60);
  if (m < 60) return tl(lang, 'fmt.minAgo', { n: m });
  const h = Math.round(m / 60);
  if (h < 24) return tl(lang, 'fmt.hAgo', { n: h });
  return fmtDate(ts, lang);
}

export function fmtNum(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Локальное время в формате дд.мм.гггг чч:мм */
export function fmtLocal(d: Date) {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
