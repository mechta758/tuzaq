// PDF-справка по делу в официальном стиле (печать браузера → «Сохранить как PDF»). Учебный стенд.
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, View } from 'react-native';
import { LogoMark } from '@/components/Logo';
import { Button, Spinner, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtFull, fmtLocal } from '@/lib/format';
import { useLabels } from '@/lib/hooks';
import { launchModeOf } from '@/lib/launch';
import { useLaunchDetail } from '@/components/common';
import { hasRequisites } from '@/lib/requisites';
import { usePrefs } from '@/lib/store';
import { REQ_KEYS } from '@/lib/types';

const INK = '#0F1B2D';
const MUTED = '#4A5A72';
const LINE = '#C9D3E1';
const NAVY = '#0B2F63';

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: LINE }}>
      <View style={{ width: '36%', padding: 7, backgroundColor: '#F3F6FB', borderRightWidth: 1, borderColor: LINE }}>
        <Txt v="small" color={MUTED}>{k}</Txt>
      </View>
      <View style={{ flex: 1, padding: 7 }}>
        <Txt v="small" color={INK}>{v}</Txt>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6, marginTop: 14 }}>
      <Txt v="h3" color={NAVY}>{title}</Txt>
      <View style={{ borderWidth: 1, borderBottomWidth: 0, borderColor: LINE }}>{children}</View>
    </View>
  );
}

export default function PrintCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tid = Number(id);
  const { t: tr } = useTranslation();
  const { scheme, flag } = useLabels();
  const operator = usePrefs((s) => s.operator);
  const launchDetail = useLaunchDetail();
  const { data, error } = useQuery({ queryKey: ['ticket', tid], queryFn: () => api.ticket(tid), enabled: tid > 0 });
  const printed = useRef(false);

  useEffect(() => {
    if (data && Platform.OS === 'web' && !printed.current) {
      printed.current = true;
      const h = setTimeout(() => window.print(), 700);
      return () => clearTimeout(h);
    }
  }, [data]);

  const back = () => (router.canGoBack() ? router.back() : router.replace(`/cases/${tid}`));

  if (error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#fff' }}>
        <Txt color={INK}>{tr('case.notFound')}</Txt>
        <Button label={tr('login.submit')} onPress={() => router.replace('/signin')} />
      </View>
    );
  }
  if (!data) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Spinner size={28} /></View>;

  const tk = data.ticket;
  const r = tk.report_data;
  const steps = [...data.audit].reverse().filter((a) => ['ticket_created', 'consent', 'launched', 'report', 'stopped', 'rejected'].includes(a.action));
  const firstReq = data.messages.find((m) => m.role === 'scammer' && hasRequisites(m.text));

  return (
    <ScrollView dataSet={{ printScroll: 1 }} style={{ flex: 1, backgroundColor: '#E9EEF5' }} contentContainerStyle={{ padding: 16, alignItems: 'center' }}>
      <View dataSet={{ noprint: 1 }} style={{ width: '100%', maxWidth: 794, flexDirection: 'row', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <Button icon="arrow-back" label={tr('print.back')} onPress={back} />
        <Button kind="primary" icon="print-outline" label={tr('print.print')} onPress={() => window.print()} />
      </View>
      <View dataSet={{ printPage: 1 }} style={{ width: '100%', maxWidth: 794, backgroundColor: '#FFFFFF', padding: 40, borderWidth: 1, borderColor: LINE, boxShadow: '0 4px 24px rgba(11,47,99,0.12)' } as object}>
        {/* шапка документа — свой знак проекта, без госсимволики */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 3, borderColor: NAVY }}>
          <LogoMark size={44} bg={NAVY} fg="#FFFFFF" net="#7DB6FF" />
          <View style={{ flex: 1 }}>
            <Txt v="h3" w="bold" color={NAVY}>Тұзақ</Txt>
            <Txt v="tiny" color={MUTED}>{tr('stand')}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="tiny" color={MUTED}>{tr('print.generated')}: {fmtLocal(new Date())}</Txt>
            <Txt v="tiny" color={MUTED}>{tr('print.operator')}: {operator}</Txt>
          </View>
        </View>
        <View style={{ alignItems: 'center', marginTop: 18, gap: 4 }}>
          <Txt v="h1" color={INK} center>{tr('print.title', { id: tk.id })}</Txt>
          <Txt v="small" color="#8A4B00" w="semibold" center>{tr('print.subtitle')}</Txt>
        </View>

        <Section title={tr('print.section1')}>
          <Row k={tr('case.received')} v={fmtFull(tk.created)} />
          <Row k={tr('statusLabel')} v={tr(`status.${tk.status}`)} />
          <Row k={tr('case.verdict')} v={tr(`verdict.${tk.verdict}`, { defaultValue: tk.verdict })} />
          <Row k={tr('case.scheme')} v={scheme(tk.scheme)} />
          <Row k={tr('case.contacts')} v={tk.contacts.join(', ') || tr('case.noContacts')} />
          {launchModeOf(data.audit) && <Row k={tr('launchMode.label')} v={tr(`launchMode.${launchModeOf(data.audit)}`)} />}
          {r && <Row k={tr('report.turns')} v={String(r.turns)} />}
          {r && <Row k={tr('report.period')} v={`${fmtFull(r.started)} — ${fmtFull(r.finished)}`} />}
        </Section>

        <Section title={tr('print.section2')}>
          {r && REQ_KEYS.some((k) => r[k]?.length) ? (
            REQ_KEYS.filter((k) => r[k]?.length).map((k) => <Row key={k} k={tr(`req.${k}`)} v={r[k].join(', ')} />)
          ) : (
            <Row k="—" v={tr('report.noReq')} />
          )}
          <Row k={tr('report.stage2')} v={r?.antifraud_sent ? `✓ ${tr('sim')}` : '—'} />
        </Section>

        <Section title={tr('print.section3')}>
          {r?.flags.length ? r.flags.map((f, i) => <Row key={f} k={String(i + 1)} v={flag(f)} />) : <Row k="—" v={tr('report.none')} />}
        </Section>

        <Section title={tr('print.section4')}>
          {steps.map((a) => (
            <Row key={a.id} k={fmtFull(a.ts)} v={a.action === 'consent' ? tr('timeline.consent', { d: a.detail || 30 }) : `${tr(`timeline.${a.action}`)}${a.action === 'launched' && a.detail ? ' → ' + launchDetail(a.detail) : ''}`} />
          ))}
          {firstReq && <Row k={fmtFull(firstReq.ts)} v={tr('timeline.first_req')} />}
        </Section>

        <Section title={tr('print.section5')}>
          {data.related.length ? (
            data.related.map((x) => <Row key={x.id} k={tr('caseN', { id: x.id })} v={tr('report.common', { n: x.common })} />)
          ) : (
            <Row k="—" v={tr('report.noRelated')} />
          )}
        </Section>

        <Txt v="tiny" color={MUTED} style={{ marginTop: 10 }}>{tr('report.masked')}</Txt>
        <Txt v="small" color={INK} style={{ marginTop: 28 }}>{tr('print.signature')}</Txt>
        <View style={{ marginTop: 24, paddingTop: 8, borderTopWidth: 1, borderColor: LINE }}>
          <Txt v="tiny" color={INK} w="semibold">{tr('trust')}</Txt>
          <Txt v="tiny" color={MUTED}>{tr('print.footer')}</Txt>
        </View>
      </View>
    </ScrollView>
  );
}
