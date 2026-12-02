// Аналитика: по схемам, по дням, реквизиты по типам, воронка. У каждого графика — «Таблица».
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChartCard, DayColumns, Funnel, HBars } from '@/components/Charts';
import { Appear } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Empty, Segmented, SkeletonCard, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDayShort, isoDay, parseTs } from '@/lib/format';
import { useAppState, useLabels } from '@/lib/hooks';
import { usePrefs } from '@/lib/store';
import { useBreakpoint } from '@/lib/theme';
import { REQ_KEYS } from '@/lib/types';

export default function Analytics() {
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const lang = usePrefs((s) => s.lang);
  const { scheme, flag } = useLabels();
  const { data } = useAppState();
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => api.audit(2000), refetchInterval: 10000 });
  const rows = useQuery({ queryKey: ['export-rows'], queryFn: () => api.exportRows(), refetchInterval: 10000 });
  const graph = useQuery({ queryKey: ['graph'], queryFn: api.graph, refetchInterval: 15000 });
  const [days, setDays] = useState<'7' | '30'>('7');

  const perDay = useMemo(() => {
    if (!data) return [];
    const now = parseTs(data.now);
    const n = Number(days);
    const counts = new Map<string, number>();
    for (const tk of data.tickets) counts.set(tk.created.slice(0, 10), (counts.get(tk.created.slice(0, 10)) ?? 0) + 1);
    return Array.from({ length: n }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (n - 1 - i));
      const key = isoDay(d);
      return { key, label: fmtDayShort(key, lang), value: counts.get(key) ?? 0 };
    });
  }, [data, days, lang]);

  const funnel = useMemo(() => {
    if (!data) return [];
    const launched = new Set((audit.data?.audit ?? []).filter((a) => a.action === 'launched' && a.ticket_id).map((a) => a.ticket_id));
    // дела, где агент уже работал, но запуск выпал из журнала (старые записи) — по статусу
    for (const tk of data.tickets) if (tk.status === 'in_work' || tk.status === 'done') launched.add(tk.id);
    const reports = (rows.data?.rows ?? []).filter((r) => r.turns != null).length;
    // дела, у которых есть общий реквизит с другим делом
    const g = graph.data;
    const linked = new Set<string>();
    if (g) {
      const byReq = new Map<string, string[]>();
      for (const e of g.edges) byReq.set(e.target, [...(byReq.get(e.target) ?? []), e.source]);
      for (const cases of byReq.values()) if (new Set(cases).size > 1) cases.forEach((c) => linked.add(c));
    }
    return [
      { key: 'tickets', label: tr('analytics.f_tickets'), value: data.stats.total },
      { key: 'launched', label: tr('analytics.f_launched'), value: launched.size },
      { key: 'reports', label: tr('analytics.f_reports'), value: reports },
      { key: 'related', label: tr('analytics.f_related'), value: linked.size },
    ];
  }, [data, audit.data, rows.data, graph.data, tr]);

  const flagsTop = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of rows.data?.rows ?? []) for (const f of r.flags) c.set(f, (c.get(f) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ key: k, label: flag(k), value: v }));
  }, [rows.data, flag]);

  if (!data) {
    return (
      <Page>
        <SkeletonCard lines={6} />
        <SkeletonCard lines={6} />
      </Page>
    );
  }
  const s = data.stats;
  const bySchemes = s.by_scheme.map(([id, v]) => ({ key: id, label: scheme(id), value: v, onPress: () => { usePrefs.getState().setFilter({ scheme: id, status: 'all' }); router.push('/cases'); } }));
  const reqs = REQ_KEYS.map((k) => ({ key: k, label: tr(`req.${k}`), value: s.requisites[k] ?? 0 }));
  const two = bp === 'desktop';
  // flex — только когда колонки стоят рядом; в одну колонку (≤1279 px) высота карточек строго по содержимому,
  // иначе flex-basis 0 делит высоту между блоками и под полосками остаётся пустое место
  const col = (grow: number) => (two ? { flex: grow } : { alignSelf: 'stretch' as const });
  const count = tr('analytics.count');

  return (
    <Page max={1400}>
      <Appear>
        <Txt v="h1" accessibilityRole="header">{tr('analytics.title')}</Txt>
        <Txt muted>{tr('analytics.subtitle')}</Txt>
      </Appear>
      <View style={{ flexDirection: two ? 'row' : 'column', gap: 18 }}>
        <Appear delay={60} style={col(1)}>
          <ChartCard
            title={tr('analytics.byDays')}
            icon="calendar-outline"
            table={{ head: [tr('analytics.day'), count], rows: perDay.map((d) => [d.label, d.value]) }}
            right={<Segmented small value={days} onChange={setDays} options={[{ value: '7', label: tr('analytics.period7') }, { value: '30', label: tr('analytics.period30') }]} />}
          >
            <DayColumns data={perDay} height={220} animKey={days} />
          </ChartCard>
        </Appear>
        <Appear delay={120} style={col(1)}>
          <ChartCard
            title={tr('analytics.funnel')}
            icon="funnel-outline"
            table={{ head: [tr('analytics.stage'), count, tr('analytics.share')], rows: funnel.map((f) => [f.label, f.value, `${String(Math.round((f.value / Math.max(1, funnel[0]?.value ?? 1)) * 1000) / 10).replace('.', ',')}%`]) }}
          >
            <Funnel data={funnel} />
          </ChartCard>
        </Appear>
      </View>
      {/* высота карточек — по содержимому, без растягивания до соседней колонки */}
      <View style={{ flexDirection: two ? 'row' : 'column', gap: 18, alignItems: two ? 'flex-start' : 'stretch' }}>
        <Appear delay={180} style={col(1.2)}>
          <ChartCard title={tr('analytics.bySchemes')} icon="git-branch-outline" table={{ head: [tr('analytics.scheme'), count], rows: bySchemes.map((d) => [d.label, d.value]) }}>
            {bySchemes.length ? <HBars data={bySchemes} /> : <Empty icon="pie-chart-outline" title={tr('analytics.noData')} />}
          </ChartCard>
        </Appear>
        <View style={{ ...col(1), gap: 18 }}>
          <Appear delay={240}>
            <ChartCard title={tr('analytics.reqTypes')} icon="finger-print-outline" table={{ head: [tr('analytics.type'), count], rows: reqs.map((d) => [d.label, d.value]) }}>
              <HBars data={reqs} />
            </ChartCard>
          </Appear>
          <Appear delay={300}>
            <ChartCard title={tr('report.flags')} icon="alert-circle-outline" table={{ head: [tr('report.flags'), count], rows: flagsTop.map((d) => [d.label, d.value]) }}>
              {flagsTop.length ? <HBars data={flagsTop} /> : <Empty icon="alert-circle-outline" title={tr('analytics.noData')} />}
            </ChartCard>
          </Appear>
        </View>
      </View>
    </Page>
  );
}
