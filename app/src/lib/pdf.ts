// PDF-справка по делу: на вебе — печатная страница /print/{id} (window.print),
// на телефоне — expo-print + expo-sharing из того же набора данных.
import { router } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { api } from './api';
import { fmtFull } from './format';
import i18n from './i18n';
import { usePrefs } from './store';
import { REQ_KEYS } from './types';

export async function openCasePdf(id: number) {
  if (Platform.OS === 'web') {
    router.push(`/print/${id}`);
    return;
  }
  const [d, labels] = await Promise.all([api.ticket(id), api.labels()]);
  const lang = usePrefs.getState().lang;
  const t = i18n.getFixedT(lang);
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
  const scheme = (k: string) => labels.schemes[lang]?.[k] ?? k;
  const r = d.ticket.report_data;
  const reqRows = r
    ? REQ_KEYS.filter((k) => r[k]?.length).map((k) => `<tr><td>${esc(t(`req.${k}`))}</td><td>${esc(r[k].join(', '))}</td></tr>`).join('')
    : '';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:Inter,Arial,sans-serif;color:#0F1B2D;padding:24px;font-size:12px}
    h1{font-size:20px;margin:0}.sub{color:#4A5A72;margin:4px 0 16px}
    table{width:100%;border-collapse:collapse;margin:8px 0 16px}td{border:1px solid #DCE3EE;padding:6px 8px;vertical-align:top}
    td:first-child{width:35%;color:#4A5A72}h2{font-size:13px;margin:16px 0 6px;color:#0B2F63}
    .foot{margin-top:24px;color:#4A5A72;font-size:10px;border-top:1px solid #DCE3EE;padding-top:8px}
  </style></head><body>
    <div class="sub">${esc(t('stand'))}</div>
    <h1>${esc(t('print.title', { id }))}</h1><div class="sub">${esc(t('print.subtitle'))}</div>
    <h2>${esc(t('print.section1'))}</h2><table>
      <tr><td>${esc(t('case.received'))}</td><td>${esc(fmtFull(d.ticket.created))}</td></tr>
      <tr><td>${esc(t('case.scheme'))}</td><td>${esc(scheme(d.ticket.scheme))}</td></tr>
      <tr><td>${esc(t('case.verdict'))}</td><td>${esc(t(`verdict.${d.ticket.verdict}`))}</td></tr>
      <tr><td>${esc(t('statusLabel'))}</td><td>${esc(t(`status.${d.ticket.status}`))}</td></tr></table>
    <h2>${esc(t('print.section2'))}</h2><table>${reqRows || `<tr><td colspan="2">${esc(t('report.noReq'))}</td></tr>`}</table>
    <div class="foot">${esc(t('print.footer'))}</div></body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
}
