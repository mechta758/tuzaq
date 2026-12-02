// Карточка дела: сведения, решение оператора, отчёт агента, связанные дела, таймлайн.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { toast } from '@/lib/feedback';
import { openCasePdf } from '@/lib/pdf';
import { fmtDateTime, fmtFull } from '@/lib/format';
import { useAppState, useCaseActions, useLabels } from '@/lib/hooks';
import { hasRequisites } from '@/lib/requisites';
import { usePrefs, useSession } from '@/lib/store';
import { radius, reqColor, useBreakpoint, useTheme } from '@/lib/theme';
import { REQ_KEYS, type ReqKey, type TicketDetail } from '@/lib/types';
import { launchModeOf } from '@/lib/launch';
import { AUDIT_ICON, ReqChip, useLaunchDetail, useWhoLabel } from './common';
import { LaunchWizard } from './LaunchWizard';
import { EvidencePanel, LiveChat, RichText, useCopyAntifraud } from './LiveChat';
import { Appear } from './motion';
import { Badge, Button, Card, Empty, SectionTitle, Segmented, SimTag, StatusBadge, Txt, VerdictBadge, type IconName } from './ui';

function useAdd(ticketId: number) {
  const { t } = useTranslation();
  const add = usePrefs((s) => s.addEvidence);
  return (kind: ReqKey, value: string) => {
    const ok = add(ticketId, { kind, value, added: new Date().toISOString() });
    toast(ok ? `${t('chat.added')}: ${value}` : t('chat.already'), ok ? 'success' : 'info');
  };
}

// ---------- шапка и решения ----------
function CaseHeader({ d }: { d: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { scheme } = useLabels();
  const lang = usePrefs((s) => s.lang);
  const tk = d.ticket;
  const mode = launchModeOf(d.audit);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Txt v="h1" accessibilityRole="header">{tr('caseN', { id: tk.id })}</Txt>
        <StatusBadge status={tk.status} />
        <VerdictBadge verdict={tk.verdict} />
        {/* режим запуска агента — из журнала дела (раздел 12) */}
        {mode && (
          <Badge
            label={`${tr('launchMode.label')}: ${tr(`launchMode.${mode}`)}`}
            fg={t.accent}
            bg={t.accentSoft}
            icon={mode === 'reply' ? 'chatbubble-ellipses-outline' : 'hourglass-outline'}
          />
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
        {/* клик по схеме — её карточка в «Справочнике схем» */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={scheme(tk.scheme)}
          accessibilityHint={tr('schemes.openHint')}
          onPress={() => router.push({ pathname: '/schemes', params: { id: tk.scheme } })}
          style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({ flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 6, paddingHorizontal: 4, marginHorizontal: -4, backgroundColor: hovered ? t.accentSoft : 'transparent' })}
        >
          <Ionicons name="git-branch-outline" size={16} color={t.accent} />
          <Txt w="semibold" style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: t.accent } as object}>{scheme(tk.scheme)}</Txt>
          <Ionicons name="library-outline" size={14} color={t.accent} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Ionicons name="time-outline" size={16} color={t.textMuted} />
          <Txt v="small" muted>{tr('case.received')}: {fmtDateTime(tk.created, lang)}</Txt>
        </View>
      </View>
    </View>
  );
}

/** «Решение оператора» — только для открытых дел (new, in_work). У закрытых — карточка «Документы». */
function DecisionBar({ d }: { d: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const setS = useSession((s) => s.set);
  const { run, pending, pendingAction } = useCaseActions(d.ticket.id);
  const st = d.ticket.status;
  const live = d.case != null; // диалог агента активен — только тогда можно сформировать отчёт
  const hasPeer = d.messages.some((m) => m.role === 'scammer');
  const busy = (a: string) => pending && pendingAction === a;
  if (st === 'done' || st === 'rejected') return <ClosedCaseDocs d={d} />;
  return (
    <Card style={{ gap: 12, borderColor: st === 'in_work' ? t.warning : t.border }}>
      <SectionTitle title={tr('case.decision')} icon="hand-left-outline" />
      <View style={{ flexDirection: bp === 'phone' ? 'column' : 'row', gap: 10, flexWrap: 'wrap' }}>
        {st === 'new' && (
          <>
            <Button kind="primary" size="lg" icon="shield-checkmark-outline" label={tr('case.launchWizard')} onPress={() => setS({ wizardFor: d.ticket.id })} full={bp === 'phone'} accessibilityHint="L" />
            <Button kind="danger" size="lg" icon="close-circle-outline" label={tr('case.reject')} onPress={() => run('reject')} loading={busy('reject')} full={bp === 'phone'} />
          </>
        )}
        {st === 'in_work' && live && (
          <Button kind="primary" size="lg" icon="document-text-outline" label={tr('case.makeReport')} onPress={() => run('report')} loading={busy('report')} disabled={!hasPeer} full={bp === 'phone'} accessibilityHint="R" />
        )}
        {st === 'in_work' && (
          <Button kind="dangerSolid" size="lg" icon="stop-circle" label={tr('case.stop')} onPress={() => run('stop')} loading={busy('stop')} full={bp === 'phone'} accessibilityHint="S" style={{ minWidth: bp === 'phone' ? undefined : 200 }} />
        )}
        <Button size="lg" icon="print-outline" label={tr('case.pdf')} onPress={() => openCasePdf(d.ticket.id)} full={bp === 'phone'} />
      </View>
      {st === 'in_work' && live && !hasPeer && <Txt v="tiny" faint>{tr('report.noneHint')}</Txt>}
    </Card>
  );
}

/** Закрытое дело (done / rejected): решений больше нет — только документы. */
function ClosedCaseDocs({ d }: { d: TicketDetail }) {
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const { copy, canCopy } = useCopyAntifraud(d);
  const st = d.ticket.status;
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle title={tr('case.docs')} icon="folder-open-outline" />
      <Txt v="small" muted>{st === 'rejected' ? tr('case.rejectedNote') : tr('case.closedNote')}</Txt>
      <View style={{ flexDirection: bp === 'phone' ? 'column' : 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button size="lg" icon="print-outline" label={tr('case.pdf')} onPress={() => openCasePdf(d.ticket.id)} full={bp === 'phone'} />
        {canCopy && <Button size="lg" icon="copy-outline" label={tr('report.copy')} onPress={copy} full={bp === 'phone'} />}
      </View>
    </Card>
  );
}

function CitizenCard({ d }: { d: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const add = useAdd(d.ticket.id);
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle title={tr('case.citizenMsg')} icon="chatbox-ellipses-outline" right={<Badge label={tr('case.anonymous')} fg={t.textMuted} bg={t.neutralSoft} icon="eye-off-outline" />} />
      <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: t.surfaceAlt, borderLeftWidth: 4, borderLeftColor: t.borderStrong }}>
        <RichText text={d.ticket.text} onPick={add} />
      </View>
      <View style={{ gap: 6 }}>
        <Txt v="small" w="semibold" muted>{tr('case.contacts')}</Txt>
        {d.ticket.contacts.length === 0 ? (
          <Txt v="small" faint>{tr('case.noContacts')}</Txt>
        ) : (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {d.ticket.contacts.map((c) => (
              <ReqChip key={c} kind={c.startsWith('@') ? 'usernames' : /t\.me/.test(c) ? 'tme' : /\d{5,}/.test(c) ? 'phones' : 'domains'} value={c} />
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

// ---------- отчёт ----------
function Stage({ n, label, done, sim, last }: { n: number; label: string; done: boolean; sim?: boolean; last?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 150, flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: done ? t.success : t.surfaceSunk, borderWidth: done ? 0 : 1, borderColor: t.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
          {done ? <Ionicons name="checkmark" size={16} color={t.mode === 'light' ? '#FFFFFF' : '#0A1120'} /> : <Txt v="tiny" w="bold" muted>{n}</Txt>}
        </View>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Txt v="small" w={done ? 'semibold' : 'regular'} muted={!done}>{label}</Txt>
        {sim && <SimTag />}
      </View>
      {!last && <Ionicons name="chevron-forward" size={16} color={t.textFaint} style={{ marginTop: 6 }} />}
    </View>
  );
}

export function ReportView({ d }: { d: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { scheme, flag } = useLabels();
  const lang = usePrefs((s) => s.lang);
  const { data } = useAppState();
  const add = useAdd(d.ticket.id);
  const { run, pending } = useCaseActions(d.ticket.id);
  const r = d.ticket.report_data;
  const hasPeer = d.messages.some((m) => m.role === 'scammer');

  if (!r) {
    return (
      <Card>
        <SectionTitle title={tr('report.title')} icon="document-text-outline" />
        <Empty icon="document-outline" title={tr('report.none')} hint={tr('report.noneHint')} />
        {d.ticket.status === 'in_work' && d.case != null && hasPeer && (
          <View style={{ alignItems: 'center' }}>
            <Button kind="primary" icon="document-text-outline" label={tr('case.makeReport')} onPress={() => run('report')} loading={pending} />
          </View>
        )}
      </Card>
    );
  }
  const total = REQ_KEYS.reduce((n, k) => n + (r[k]?.length ?? 0), 0);
  return (
    <Appear>
      <Card style={{ gap: 16 }}>
        <SectionTitle title={tr('report.title')} icon="document-text-outline" sub={`${fmtFull(r.started)} — ${fmtFull(r.finished)}`} />
        {/* статус-шкала */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: t.surfaceAlt }}>
          <Stage n={1} label={tr('report.stage1')} done />
          <Stage n={2} label={tr('report.stage2')} done={!!r.antifraud_sent} sim />
          <Stage n={3} label={tr('report.stage3')} done={!!r.antifraud_sent && d.ticket.status === 'done'} sim last />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          <Meta icon="git-branch-outline" label={tr('case.scheme')} value={scheme(r.scheme)} />
          <Meta icon="chatbubble-outline" label={tr('report.turns')} value={String(r.turns)} />
          <Meta icon="person-outline" label={tr('report.actor')} value={r.actor} />
          <Meta icon="calendar-outline" label={tr('report.period')} value={fmtDateTime(r.started, lang)} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt w="semibold">{tr('report.flags')}</Txt>
          {r.flags.map((f) => (
            <View key={f} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <Ionicons name="alert-circle" size={16} color={t.danger} style={{ marginTop: 2 }} />
              <Txt v="small" style={{ flex: 1 }}>{flag(f)}</Txt>
            </View>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <Txt w="semibold">{tr('report.requisites')}</Txt>
          {total === 0 && <Txt v="small" muted>{tr('report.noReq')}</Txt>}
          {REQ_KEYS.filter((k) => r[k]?.length).map((k) => (
            <View key={k} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: reqColor(t, k) }} />
                <Txt v="small" w="medium" muted>{tr(`req.${k}`)} · {r[k].length}</Txt>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {r[k].map((v) => <ReqChip key={v} kind={k} value={v} onPress={() => add(k, v)} />)}
              </View>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Ionicons name="lock-closed-outline" size={13} color={t.textFaint} />
            <Txt v="tiny" faint style={{ flex: 1 }}>{tr('report.masked')}</Txt>
          </View>
        </View>
        {/* связанные дела */}
        <View style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: d.related.length ? t.accent : t.border, backgroundColor: d.related.length ? t.accentSoft : 'transparent' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="git-network-outline" size={18} color={t.accent} />
            <Txt w="semibold" style={{ flex: 1 }}>{tr('report.related')}</Txt>
            {d.related.length > 0 && <Button size="sm" kind="ghost" icon="arrow-forward" label={tr('nav.graph')} onPress={() => router.push('/graph')} />}
          </View>
          {d.related.length === 0 ? (
            <Txt v="small" muted>{tr('report.noRelated')}</Txt>
          ) : (
            <>
              <Txt v="tiny" muted>{tr('report.relatedHint')}</Txt>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {d.related.map((x) => {
                  const tk = data?.tickets.find((y) => y.id === x.id);
                  return (
                    <Button
                      key={x.id}
                      icon="link-outline"
                      label={`${tr('caseN', { id: x.id })}${tk ? ' · ' + scheme(tk.scheme) : ''} · ${tr('report.common', { n: x.common })}`}
                      onPress={() => router.push(`/cases/${x.id}`)}
                    />
                  );
                })}
              </View>
            </>
          )}
        </View>
      </Card>
    </Appear>
  );
}

function Meta({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8, minWidth: 150, flexShrink: 1 }}>
      <Ionicons name={icon} size={16} color={t.textMuted} style={{ marginTop: 2 }} />
      <View style={{ flexShrink: 1 }}>
        <Txt v="tiny" faint>{label}</Txt>
        <Txt v="small" w="semibold">{value}</Txt>
      </View>
    </View>
  );
}

// ---------- таймлайн ----------
interface TLItem { key: string; ts: string; icon: IconName; text: string; sub?: string; tone: 'accent' | 'success' | 'danger' | 'warning' }

export function Timeline({ d }: { d: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const lang = usePrefs((s) => s.lang);
  const who = useWhoLabel();
  const launchDetail = useLaunchDetail();
  const items = useMemo(() => {
    const out: TLItem[] = [];
    const toneOf: Record<string, TLItem['tone']> = { ticket_created: 'accent', consent: 'success', launched: 'accent', report: 'success', stopped: 'danger', rejected: 'danger' };
    for (const a of [...d.audit].reverse()) {
      if (!(a.action in toneOf)) continue;
      const text = a.action === 'consent' ? tr('timeline.consent', { d: a.detail || 30 }) : tr(`timeline.${a.action}`);
      out.push({ key: `a${a.id}`, ts: a.ts, icon: AUDIT_ICON[a.action] ?? 'ellipse-outline', text, sub: who(a.who) + (a.action === 'launched' && a.detail ? ` → ${launchDetail(a.detail)}` : a.action === 'report' && a.detail ? ` · ${tr('queue.reqN', { n: a.detail })}` : ''), tone: toneOf[a.action] });
    }
    // кто начал переписку: в режиме «Ожидание» первым пишет вербовщик
    const first = d.messages[0];
    if (first?.role === 'scammer') out.push({ key: 'm-peer-first', ts: first.ts, icon: 'chatbubble-outline', text: tr('timeline.peer_first'), sub: tr('chat.peer'), tone: 'warning' });
    const firstAgent = d.messages.find((m) => m.role === 'agent');
    if (firstAgent) out.push({ key: 'm-first', ts: firstAgent.ts, icon: 'sparkles-outline', text: tr('timeline.first_message'), sub: tr('chat.agent'), tone: 'accent' });
    const firstReq = d.messages.find((m) => m.role === 'scammer' && hasRequisites(m.text));
    if (firstReq) out.push({ key: 'm-req', ts: firstReq.ts, icon: 'finger-print-outline', text: tr('timeline.first_req'), sub: tr('chat.peer'), tone: 'warning' });
    return out.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
  }, [d, tr, who, launchDetail]);
  const color = { accent: t.accent, success: t.success, danger: t.danger, warning: t.warning };
  return (
    <Card>
      <SectionTitle title={tr('timeline.title')} icon="git-commit-outline" />
      {items.length === 0 && <Txt v="small" muted>{tr('timeline.empty')}</Txt>}
      {items.map((it, i) => (
        <Appear key={it.key} delay={i * 90}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 32 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.surfaceSunk, borderWidth: 2, borderColor: color[it.tone], alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={it.icon} size={15} color={color[it.tone]} />
              </View>
              {i < items.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: t.border }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: 16, gap: 2 }}>
              <Txt v="small" w="semibold">{it.text}</Txt>
              <Txt v="tiny" faint>{fmtDateTime(it.ts, lang)}{it.sub ? ` · ${it.sub}` : ''}</Txt>
            </View>
          </View>
        </Appear>
      ))}
    </Card>
  );
}

// ---------- карточка целиком ----------
type Tab = 'case' | 'chat' | 'report' | 'timeline';

export function CaseView({ d, split }: { d: TicketDetail; split: boolean }) {
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const st = d.ticket.status;
  const [tab, setTab] = useState<Tab>(st === 'in_work' ? 'chat' : 'case');
  const pad = bp === 'phone' ? 12 : 20;
  const t = useTheme();

  if (split) {
    // широкий экран: переписка — в правой колонке, здесь — дело, отчёт, таймлайн
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad, gap: 16 }}>
        <Appear><CaseHeader d={d} /></Appear>
        <Appear delay={60}><DecisionBar d={d} /></Appear>
        <Appear delay={120}><CitizenCard d={d} /></Appear>
        <ReportView d={d} />
        <Timeline d={d} />
        <LaunchWizard ticket={d.ticket} />
      </ScrollView>
    );
  }
  const tabs: { value: Tab; label: string; icon: IconName }[] = [
    { value: 'case', label: tr('case.tabs.case'), icon: 'document-outline' },
    { value: 'chat', label: tr('case.tabs.chat'), icon: 'chatbubbles-outline' },
    { value: 'report', label: tr('case.tabs.report'), icon: 'document-text-outline' },
    { value: 'timeline', label: tr('case.tabs.timeline'), icon: 'git-commit-outline' },
  ];
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: pad, gap: 14 }} stickyHeaderIndices={[1]}>
      <CaseHeader d={d} />
      <View style={{ backgroundColor: t.bg, paddingVertical: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Segmented value={tab} onChange={setTab} options={tabs} />
        </ScrollView>
      </View>
      {tab === 'case' && (
        <>
          <DecisionBar d={d} />
          <CitizenCard d={d} />
        </>
      )}
      {tab === 'chat' && (
        <>
          <LiveChat detail={d} />
          {st === 'in_work' && <DecisionBar d={d} />}
          <EvidencePanel detail={d} />
        </>
      )}
      {tab === 'report' && (
        <>
          <ReportView d={d} />
          <EvidencePanel detail={d} />
        </>
      )}
      {tab === 'timeline' && <Timeline d={d} />}
      <LaunchWizard ticket={d.ticket} />
      {Platform.OS === 'web' && <View style={{ height: 8 }} />}
    </ScrollView>
  );
}
