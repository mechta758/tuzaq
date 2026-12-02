// Выгрузки: CSV (свой), Excel (SheetJS). Только маски реквизитов, без текстов граждан.
import { Platform, Share } from 'react-native';
import * as XLSX from 'xlsx';
import { fmtFull } from './format';
import type { AuditRow, ExportRow, ReportData } from './types';
import { REQ_KEYS } from './types';

type T = (k: string, o?: Record<string, unknown>) => string;

function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  // защита от CSV-инъекций при открытии в Excel
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

function download(name: string, data: BlobPart, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

export function casesTable(rows: ExportRow[], t: T, scheme: (id: string) => string, flag: (id: string) => string) {
  const head = [
    t('journal.ticket'), t('case.received'), t('statusLabel'),
    t('case.verdict'), t('case.scheme'), t('report.turns'), ...REQ_KEYS.map((k) => t(`req.${k}`)), t('report.flags'),
    t('report.stage2'),
  ];
  const body = rows.map((r) => [
    r.id, fmtFull(r.created), t(`status.${r.status}`), t(`verdict.${r.verdict}`, { defaultValue: r.verdict }),
    scheme(r.scheme), r.turns ?? '', ...REQ_KEYS.map((k) => r[k].join('; ')), r.flags.map(flag).join('; '),
    r.antifraud_sent ? `✓ ${t('sim')}` : '',
  ]);
  return [head, ...body];
}

export async function exportCases(kind: 'csv' | 'xlsx', table: (string | number)[][]) {
  const name = `tuzaq_cases_${stamp()}`;
  if (Platform.OS !== 'web') {
    await Share.share({ message: toCsv(table) });
    return;
  }
  if (kind === 'csv') {
    download(`${name}.csv`, toCsv(table), 'text/csv;charset=utf-8');
    return;
  }
  const ws = XLSX.utils.aoa_to_sheet(table);
  ws['!cols'] = table[0].map((_, i) => ({ wch: Math.min(48, Math.max(10, ...table.map((r) => String(r[i] ?? '').length))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tuzaq');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  download(`${name}.xlsx`, out, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function exportAudit(rows: AuditRow[], t: T, whoLabel: (w: string) => string) {
  const table = [
    [t('journal.time'), t('journal.who'), t('journal.action'), t('journal.ticket'), t('journal.detail')],
    ...rows.map((a) => [fmtFull(a.ts), whoLabel(a.who), t(`actions.${a.action}`, { defaultValue: a.action }), a.ticket_id ?? '', a.detail]),
  ];
  if (Platform.OS !== 'web') {
    await Share.share({ message: toCsv(table) });
    return;
  }
  download(`tuzaq_journal_${stamp()}.csv`, toCsv(table), 'text/csv;charset=utf-8');
}

/** Текст запроса в Антифрод-центр: только маски. */
export function antifraudText(
  id: number,
  report: ReportData | null,
  evidence: { kind: string; value: string }[],
  t: T,
  scheme: (id: string) => string,
) {
  const lines = [t('report.requestTitle'), `${t('caseN', { id })}${report ? ' · ' + scheme(report.scheme) : ''}`, ''];
  for (const k of REQ_KEYS) {
    const vals = new Set<string>([...(report?.[k] ?? []), ...evidence.filter((e) => e.kind === k).map((e) => e.value)]);
    if (vals.size) lines.push(`${t(`req.${k}`)}: ${[...vals].join(', ')}`);
  }
  lines.push('', t('report.masked'));
  return lines.join('\n');
}
