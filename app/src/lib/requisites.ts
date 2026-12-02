// Поиск реквизитов в тексте переписки и маскирование (формат масок — как в backend/rules.py).
// Полные номера карт, телефонов и IBAN в интерфейс не выводятся. Реквизиты из API (отчёт) уже замаскированы
// бэкендом — их не пересчитываем.
import type { ReqKey } from './types';

export interface Segment {
  text: string; // то, что показываем (для карт, телефонов и IBAN — маска)
  kind?: ReqKey;
  value?: string; // значение для доказательств (тоже маска)
}

const digits = (s: string) => s.replace(/\D/g, '');

export function maskCard(raw: string): string {
  const d = digits(raw);
  if (d.length < 12) return raw;
  const first = d.slice(0, 6);
  const last = d.slice(-4);
  const middle = '*'.repeat(d.length - 10);
  const all = first + middle + last;
  return all.replace(/(.{4})/g, '$1 ').trim();
}

// Формат как в backend/rules.py: KZ1234**********5678 (без пробелов)
export function maskIban(raw: string): string {
  const s = raw.replace(/\s/g, '').toUpperCase();
  if (s.length < 12) return raw;
  return s.slice(0, 6) + '*'.repeat(s.length - 10) + s.slice(-4);
}

function luhnOk(d: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = d.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

// Формат как в backend/rules.py: +7 700 *** 00 00
export function maskPhone(raw: string): string {
  let d = digits(raw);
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  if (d.length !== 11) return raw.trim();
  return `+${d[0]} ${d.slice(1, 4)} *** ${d.slice(7, 9)} ${d.slice(9)}`;
}

interface Rule {
  kind: ReqKey;
  re: RegExp;
  display: (m: string) => string;
  accept?: (m: string) => boolean;
}

// Порядок важен: более конкретные шаблоны раньше
const RULES: Rule[] = [
  { kind: 'tme', re: /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/[A-Za-z0-9_+/-]{3,}/gi, display: (m) => m.replace(/^https?:\/\//i, '') },
  { kind: 'ibans', re: /\bKZ\d{2}(?:\s?[A-Z0-9]){16}\b/gi, display: maskIban },
  {
    kind: 'cards',
    re: /\b(?:\d[ -]?){15,18}\d\b/g,
    display: maskCard,
    accept: (m) => {
      const d = digits(m);
      return d.length >= 16 && d.length <= 19 && (luhnOk(d) || d.length === 16);
    },
  },
  {
    kind: 'phones',
    re: /(?:\+7|\b8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g,
    display: maskPhone,
  },
  {
    kind: 'domains',
    re: /\b(?:https?:\/\/)?(?:[a-z0-9-]+(?:\.|\[\.\]))+(?:kz|ru|com|net|org|info|xyz|top|site|online|shop|store|biz|pro|club|io|me|app|link|click|demo)\b(?:\/[^\s,;)]*)?/gi,
    display: (m) => m.replace(/^https?:\/\//i, ''),
    accept: (m) => !/^(?:https?:\/\/)?(?:t|telegram)\.me\b/i.test(m),
  },
  {
    kind: 'usernames',
    re: /(^|[^\w@./])(@[A-Za-z][A-Za-z0-9_]{3,31})\b/g,
    display: (m) => m,
  },
];

/** Разбивает текст на обычные куски и реквизиты. */
export function splitRequisites(text: string): Segment[] {
  const found: { start: number; end: number; kind: ReqKey; shown: string }[] = [];
  for (const r of RULES) {
    r.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = r.re.exec(text))) {
      let start = m.index;
      let match = m[0];
      if (r.kind === 'usernames') {
        start += m[1].length;
        match = m[2];
      }
      const end = start + match.length;
      if (r.accept && !r.accept(match)) continue;
      if (found.some((f) => start < f.end && end > f.start)) continue;
      found.push({ start, end, kind: r.kind, shown: r.display(match) });
    }
  }
  found.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  for (const f of found) {
    if (f.start > pos) out.push({ text: text.slice(pos, f.start) });
    out.push({ text: f.shown, kind: f.kind, value: f.shown });
    pos = f.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

/** Текст сообщения с замаскированными картами, телефонами и IBAN — для любых выводов (поиск, копирование). */
export function safeText(text: string): string {
  return splitRequisites(text)
    .map((s) => s.text)
    .join('');
}

export function hasRequisites(text: string): boolean {
  return splitRequisites(text).some((s) => s.kind);
}
