// Режим запуска агента (раздел 12 ТЗ). Бэкенд пишет в журнал launched.detail = «имя · режим»
// (подписи — hub.LAUNCH_MODES). Здесь разбираем эту строку, чтобы показать режим на языке интерфейса.
import type { AuditRow } from './types';

export type LaunchMode = 'reply' | 'wait';
export const LAUNCH_MODES: LaunchMode[] = ['reply', 'wait'];

// метки из backend/hub.py: LAUNCH_MODES — это данные журнала, не текст интерфейса
const MARKER: Record<LaunchMode, string> = {
  reply: 'отклик на объявление', // i18n-ok: метка бэкенда в журнале
  wait: 'ожидание сообщения', // i18n-ok: метка бэкенда в журнале
};

/** «Сандугаш · ожидание сообщения» → { actor: 'Сандугаш', mode: 'wait' }. Старые записи без режима → mode: null. */
export function parseLaunch(detail: string | null | undefined): { actor: string; mode: LaunchMode | null } {
  const d = (detail ?? '').trim();
  for (const m of LAUNCH_MODES) {
    const tail = ` · ${MARKER[m]}`;
    if (d.endsWith(tail)) return { actor: d.slice(0, -tail.length), mode: m };
  }
  return { actor: d, mode: null };
}

/** Режим последнего запуска по делу (из журнала дела). */
export function launchModeOf(audit: AuditRow[] | undefined): LaunchMode | null {
  const last = (audit ?? []).filter((a) => a.action === 'launched').sort((a, b) => b.id - a.id)[0];
  return last ? parseLaunch(last.detail).mode : null;
}
