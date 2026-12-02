// Командный центр: KPI, лента событий, активные диалоги, мини-графики. Все числа — из /api/state.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { DayColumns, HBars, Sparkline } from '@/components/Charts';
import { AuditItem, TicketRow } from '@/components/common';
import { Appear, CountUp } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Button, Card, Empty, PulseDot, SectionTitle, Skeleton, SkeletonCard, Txt, type IconName } from '@/components/ui';
import { barWidth } from '@/lib/bars';
import { fmtDayShort, parseTs } from '@/lib/format';
import { useAppState, useLabels } from '@/lib/hooks';
import { usePrefs } from '@/lib/store';
import { radius, statusColor, useBreakpoint, useTheme } from '@/lib/theme';

function Kpi({ icon, label, sub, value, color, delay, extra, pulse }: { icon: IconName; label: string; sub: string; value: number; color: string; delay: number; extra?: React.ReactNode; pulse?: boolean }) {
  const t = useTheme();
  return (
    <Appear delay={delay} style={{ flexGrow: 1, flexBasis: 0, minWidth: 0 }}>
      <Card style={{ gap: 8, height: '100%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: t.surfaceSunk, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={18} color={color} />
          </View>
          <Txt v="small" w="semibold" muted style={{ flex: 1 }}>{label}</Txt>
          {/* «пульс» — индикатор «есть новые», стоит у заголовка, чтобы не выглядеть графиком */}
          {pulse ? <PulseDot color={t.accent} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
          <CountUp value={value} v="display" w="bold" />
          {extra}
        </View>
        <Txt v="tiny" faint>{sub}</Txt>
      </Card>
    </Appear>
  );
}

export default function Home() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const lang = usePrefs((s) => s.lang);
  const operator = usePrefs((s) => s.operator);
  const { data, isLoading } = useAppState();
  const { scheme } = useLabels();

  if (isLoading || !data) {
    return (
      <Page>
        <Skeleton h={28} w="40%" />
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
          {Array.from({ length: 6 }).map((_, i) => <View key={i} style={{ flexBasis: bp === 'phone' ? '45%' : '15%', flexGrow: 1 }}><SkeletonCard lines={2} /></View>)}
        </View>
        <SkeletonCard lines={6} />
      </Page>
    );
  }

  const s = data.stats;
  const now = parseTs(data.now);
  const cols = bp === 'desktop' ? 6 : bp === 'tablet' ? 3 : 2;
  const kpis = [
    { icon: 'albums-outline' as IconName, label: tr('kpi.total'), sub: tr('kpi.totalSub'), value: s.total, color: t.accent, extra: <Sparkline values={s.per_day.map((d) => d[1])} width={72} /> },
    { icon: statusColor(t, 'new').icon as IconName, label: tr('kpi.new'), sub: tr('kpi.newSub'), value: s.by_status.new, color: statusColor(t, 'new').fg, pulse: s.by_status.new > 0 },
    { icon: statusColor(t, 'in_work').icon as IconName, label: tr('kpi.in_work'), sub: tr('kpi.in_workSub'), value: s.by_status.in_work, color: statusColor(t, 'in_work').fg },
    { icon: statusColor(t, 'done').icon as IconName, label: tr('kpi.done'), sub: tr('kpi.doneSub'), value: s.by_status.done, color: statusColor(t, 'done').fg },
    { icon: 'finger-print-outline' as IconName, label: tr('kpi.req'), sub: tr('kpi.reqSub'), value: s.requisites_total, color: t.accent },
    {
      icon: 'chatbubbles-outline' as IconName, label: tr('kpi.budget'), sub: tr('kpi.budgetSub', { limit: data.budget.limit }), value: data.budget.used, color: t.accent,
      extra: (
        <View style={{ width: 64, height: 6, borderRadius: 3, backgroundColor: t.surfaceSunk, overflow: 'hidden', marginBottom: 8 }}>
          <View style={{ width: barWidth(Math.min(data.budget.used, data.budget.limit), data.budget.limit), height: '100%', backgroundColor: t.series }} />
        </View>
      ),
    },
  ];
  const rows: (typeof kpis)[] = [];
  for (let i = 0; i < kpis.length; i += cols) rows.push(kpis.slice(i, i + cols));

  const newTickets = data.tickets.filter((x) => x.status === 'new').slice(0, 4);
  const week = s.per_day.map(([d, v]) => ({ key: d, label: fmtDayShort(d, lang), value: v }));
  const top = s.by_scheme.slice(0, 5).map(([id, v]) => ({ key: id, label: scheme(id), value: v }));
  const two = bp === 'desktop';

  return (
    <Page max={1400}>
      <Appear>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <View>
            <Txt v="tiny" w="semibold" color={t.accent} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{tr('home.greeting', { name: operator })}</Txt>
            <Txt v="h1" accessibilityRole="header">{tr('home.title')}</Txt>
          </View>
          <Button kind="primary" icon="file-tray-full-outline" label={tr('home.openQueue')} onPress={() => router.push('/cases')} />
        </View>
      </Appear>

      <View style={{ gap: 12 }}>
        {rows.map((r, j) => (
          <View key={j} style={{ flexDirection: 'row', gap: 12 }}>
            {r.map((k, i) => <Kpi key={k.label} {...k} delay={(j * cols + i) * 60} />)}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: two ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>
        <View style={{ flex: two ? 1.35 : undefined, gap: 18 }}>
          <Appear delay={200}>
            <Card>
              <SectionTitle title={tr('home.newQueue')} icon="mail-unread-outline" right={<Button kind="ghost" size="sm" label={tr('home.openQueue')} icon="arrow-forward" onPress={() => router.push('/cases')} />} />
              {newTickets.length === 0 ? (
                <Empty icon="checkmark-done-outline" title={tr('home.newQueueEmpty')} />
              ) : (
                <View style={{ gap: 8 }}>
                  {newTickets.map((tk) => <TicketRow key={tk.id} tk={tk} onPress={() => router.push(`/cases/${tk.id}`)} />)}
                </View>
              )}
            </Card>
          </Appear>
          <View style={{ flexDirection: bp === 'phone' ? 'column' : 'row', gap: 18 }}>
            <Appear delay={260} style={{ flex: 1 }}>
              <Card style={{ flex: 1 }}>
                <SectionTitle title={tr('home.week')} icon="calendar-outline" />
                <DayColumns data={week} height={170} />
              </Card>
            </Appear>
            <Appear delay={320} style={{ flex: 1 }}>
              <Card style={{ flex: 1 }}>
                <SectionTitle title={tr('home.topSchemes')} icon="pie-chart-outline" />
                {top.length ? <HBars data={top} /> : <Empty icon="pie-chart-outline" title={tr('analytics.noData')} />}
              </Card>
            </Appear>
          </View>
        </View>

        <View style={{ flex: two ? 1 : undefined, gap: 18 }}>
          <Appear delay={240}>
            <Card>
              <SectionTitle title={tr('home.active')} icon="radio-outline" />
              {data.active.length === 0 ? (
                <Txt v="small" muted>{tr('home.activeEmpty')}</Txt>
              ) : (
                <View style={{ gap: 8 }}>
                  {data.active.map((c) => (
                    <Button
                      key={c.ticket_id}
                      full
                      label={`${tr('caseN', { id: c.ticket_id })} · ${c.actor} · ${tr('home.turns', { n: c.turns })}`}
                      icon={c.typing ? 'ellipsis-horizontal' : 'radio-outline'}
                      onPress={() => router.push(`/cases/${c.ticket_id}`)}
                      style={{ justifyContent: 'flex-start', borderColor: t.warning }}
                    />
                  ))}
                </View>
              )}
            </Card>
          </Appear>
          <Appear delay={300}>
            <Card>
              <SectionTitle title={tr('home.feed')} icon="pulse-outline" />
              {data.audit.length === 0 ? (
                <Txt v="small" muted>{tr('home.feedEmpty')}</Txt>
              ) : (
                <View style={{ gap: 2 }}>
                  {data.audit.slice(0, 12).map((a) => (
                    <AuditItem key={a.id} a={a} now={now} onOpen={(id) => router.push(`/cases/${id}`)} />
                  ))}
                </View>
              )}
              <View style={{ marginTop: 8, borderRadius: radius.md }}>
                <Button kind="ghost" size="sm" label={tr('nav.journal')} icon="arrow-forward" onPress={() => router.push('/journal')} />
              </View>
            </Card>
          </Appear>
        </View>
      </View>
    </Page>
  );
}
