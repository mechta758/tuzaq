// Очередь заявок: фильтры (статус, схема, вердикт, период), поиск, сортировка, сохранённые фильтры, выгрузка.
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated as RNAnimated, PanResponder, Platform, ScrollView, TextInput, View } from 'react-native';
import { api } from '@/lib/api';
import { casesTable, exportCases } from '@/lib/export';
import { toast } from '@/lib/feedback';
import { isoDay, parseTs } from '@/lib/format';
import { useAppState, useCaseActions, useLabels } from '@/lib/hooks';
import { DEFAULT_FILTER, type QueueFilter, usePrefs, useSession } from '@/lib/store';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';
import { type ExportRow, REQ_KEYS, STATUSES, type TicketShort } from '@/lib/types';
import { TicketRow } from './common';
import { Appear } from './motion';
import { Button, Chip, Empty, Field, IconButton, Select, SkeletonCard, Txt } from './ui';

const digits = (s: string) => s.replace(/\D/g, '');

function inPeriod(created: string, f: QueueFilter, now: Date) {
  if (f.period === 'all') return true;
  const d = parseTs(created);
  const day = isoDay(d);
  if (f.period === 'today') return day === isoDay(now);
  if (f.period === '7d' || f.period === '30d') {
    const from = new Date(now);
    from.setDate(from.getDate() - (f.period === '7d' ? 6 : 29));
    return day >= isoDay(from);
  }
  // свой период
  if (f.from && day < f.from) return false;
  if (f.to && day > f.to) return false;
  return true;
}

export function useFilteredTickets() {
  const { data } = useAppState();
  const f = usePrefs((s) => s.filter);
  const { scheme } = useLabels();
  // маски реквизитов из отчётов — для поиска по карте/телефону
  const rows = useQuery({ queryKey: ['export-rows'], queryFn: () => api.exportRows(), refetchInterval: 10000, enabled: !!f.q.trim() });

  return useMemo(() => {
    const tickets = data?.tickets ?? [];
    const now = data ? parseTs(data.now) : new Date();
    const byId = new Map<number, ExportRow>((rows.data?.rows ?? []).map((r) => [r.id, r]));
    const q = f.q.trim().toLowerCase();
    const qd = digits(q);
    const matchQ = (tk: TicketShort) => {
      if (!q) return true;
      if (/^[#№]?\d{1,5}$/.test(q) && String(tk.id) === q.replace(/^[#№]/, '')) return true;
      const r = byId.get(tk.id);
      const req = r ? REQ_KEYS.flatMap((k) => r[k]) : [];
      const hay = [tk.preview, scheme(tk.scheme), ...tk.contacts, ...req].join(' ').toLowerCase();
      if (hay.includes(q)) return true;
      if (qd.length >= 4) return [tk.preview, ...req].some((x) => digits(x).includes(qd));
      return false;
    };
    const base = (tk: TicketShort, skip?: 'status' | 'verdict' | 'period') =>
      (skip === 'status' || f.status === 'all' || tk.status === f.status) &&
      (f.scheme === 'all' || tk.scheme === f.scheme) &&
      (skip === 'verdict' || f.verdict === 'all' || tk.verdict === f.verdict) &&
      (skip === 'period' || inPeriod(tk.created, f, now)) &&
      matchQ(tk);
    const list = tickets.filter((tk) => base(tk));
    const order: Record<string, number> = { new: 0, in_work: 1, done: 2, rejected: 3 };
    list.sort((a, b) =>
      f.sort === 'old_first' ? a.id - b.id
        : f.sort === 'requisites' ? b.requisites - a.requisites || b.id - a.id
          : f.sort === 'status' ? order[a.status] - order[b.status] || b.id - a.id
            : b.id - a.id,
    );
    const statusCounts: Record<string, number> = { all: 0 };
    for (const tk of tickets) {
      if (!base(tk, 'status')) continue;
      statusCounts.all++;
      statusCounts[tk.status] = (statusCounts[tk.status] ?? 0) + 1;
    }
    const verdictCounts: Record<string, number> = { all: 0 };
    for (const tk of tickets) {
      if (!base(tk, 'verdict')) continue;
      verdictCounts.all++;
      verdictCounts[tk.verdict] = (verdictCounts[tk.verdict] ?? 0) + 1;
    }
    const periodCounts: Record<string, number> = {};
    for (const p of ['all', 'today', '7d', '30d'] as const) {
      periodCounts[p] = tickets.filter((tk) => base(tk, 'period') && inPeriod(tk.created, { ...f, period: p }, now)).length;
    }
    const schemes = new Map<string, number>();
    for (const tk of tickets) schemes.set(tk.scheme, (schemes.get(tk.scheme) ?? 0) + 1);
    return { list, statusCounts, verdictCounts, periodCounts, schemes, total: tickets.length, loading: !data };
  }, [data, f, rows.data, scheme]);
}

/** Карточка с жестом на телефоне: вправо — открыть, влево — отклонить (с подтверждением). */
function SwipeRow({ tk, children }: { tk: TicketShort; children: React.ReactNode }) {
  const t = useTheme();
  const x = useRef(new RNAnimated.Value(0)).current;
  const { run } = useCaseActions(tk.id);
  const canReject = tk.status === 'new';
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_, g) => x.setValue(canReject ? g.dx : Math.max(0, g.dx)),
        onPanResponderRelease: (_, g) => {
          RNAnimated.spring(x, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
          if (g.dx > 90) router.push(`/cases/${tk.id}`);
          else if (g.dx < -90 && canReject) run('reject');
        },
        onPanResponderTerminate: () => RNAnimated.spring(x, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start(),
      }),
    [x, tk.id, canReject, run],
  );
  return (
    <View style={{ borderRadius: radius.md, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Ionicons name="open-outline" size={20} color={t.accent} />
        </View>
        {canReject && <Ionicons name="close-circle-outline" size={22} color={t.danger} />}
      </View>
      <RNAnimated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>
        {children}
      </RNAnimated.View>
    </View>
  );
}

export function QueuePanel({ selectedId }: { selectedId: number | null }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const f = usePrefs((s) => s.filter);
  const setFilter = usePrefs((s) => s.setFilter);
  const saved = usePrefs((s) => s.savedFilters);
  const setP = usePrefs((s) => s.set);
  const focusTick = useSession((s) => s.searchFocusTick);
  const setS = useSession((s) => s.set);
  const { scheme, flag } = useLabels();
  const { list, statusCounts, verdictCounts, periodCounts, schemes, loading } = useFilteredTickets();
  const [showFilters, setShowFilters] = useState(
    () => f.scheme !== 'all' || f.verdict !== 'all' || f.period !== 'all' || f.sort !== 'new_first' || saved.length > 0,
  );
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [exporting, setExporting] = useState(false);
  const search = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    setS({ queueIds: list.map((x) => x.id) });
  }, [list, setS]);
  useEffect(() => {
    if (focusTick) search.current?.focus();
  }, [focusTick]);

  const dirty = JSON.stringify({ ...f, sort: 'new_first' }) !== JSON.stringify(DEFAULT_FILTER);

  const doExport = async (kind: 'csv' | 'xlsx') => {
    setExporting(true);
    try {
      const { rows } = await api.exportRows(kind);
      const ids = new Set(list.map((x) => x.id));
      await exportCases(kind, casesTable(rows.filter((r) => ids.has(r.id)), tr as never, scheme, flag));
    } catch {
      toast(tr('errors.network'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const saveFilter = () => {
    const name = saveName.trim();
    if (!name) return;
    setP({ savedFilters: [...saved.filter((s) => s.name !== name), { name, filter: f }] });
    setSaving(false);
    setSaveName('');
    toast(tr('done'), 'success');
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: t.border, backgroundColor: t.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt v="h2" style={{ flex: 1 }} accessibilityRole="header">{tr('queue.title')}</Txt>
          <Button size="sm" kind={showFilters ? 'secondary' : 'ghost'} icon={showFilters ? 'options' : 'options-outline'} label={dirty ? `${tr('queue.filters')} •` : tr('queue.filters')} onPress={() => setShowFilters(!showFilters)} accessibilityState={{ expanded: showFilters }} />
        </View>
        <Field ref={search} icon="search" placeholder={tr('queue.searchShort')} value={f.q} onChangeText={(q) => setFilter({ q })} clearButtonMode="while-editing" accessibilityLabel={tr('queue.search')} />
        {/* чипы статусов переносятся на следующую строку — без горизонтальной прокрутки */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {(['all', ...STATUSES] as const).map((s) => (
            <Chip key={s} label={tr(`statusPl.${s}`)} count={statusCounts[s] ?? 0} active={f.status === s} onPress={() => setFilter({ status: s })} />
          ))}
        </View>
        {showFilters && (
          <Appear dir="fade" style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Select
                label={tr('queue.scheme')}
                icon="git-branch-outline"
                value={f.scheme}
                onChange={(v) => setFilter({ scheme: v })}
                options={[{ value: 'all', label: tr('queue.allSchemes'), count: [...schemes.values()].reduce((a, b) => a + b, 0) }, ...[...schemes.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ value: id, label: scheme(id), count: n }))]}
              />
              <Select
                label={tr('queue.sort')}
                icon="swap-vertical-outline"
                value={f.sort}
                onChange={(v) => setFilter({ sort: v })}
                options={(['new_first', 'old_first', 'requisites', 'status'] as const).map((s) => ({ value: s, label: tr(`queue.s_${s}`) }))}
              />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(['all', 'scam', 'suspicious'] as const).map((v) => (
                <Chip key={v} label={tr(`verdict.${v}`)} icon={v === 'scam' ? 'warning-outline' : v === 'suspicious' ? 'alert-circle-outline' : undefined} count={verdictCounts[v] ?? 0} active={f.verdict === v} onPress={() => setFilter({ verdict: v })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(['all', 'today', '7d', '30d', 'custom'] as const).map((p) => (
                <Chip key={p} label={tr(`queue.p_${p}`)} icon={p === 'custom' ? 'calendar-outline' : undefined} count={p === 'custom' ? undefined : periodCounts[p]} active={f.period === p} onPress={() => setFilter({ period: p })} />
              ))}
            </View>
            {f.period === 'custom' && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Field containerStyle={{ flex: 1 }} placeholder={tr('queue.from')} value={f.from} onChangeText={(v) => setFilter({ from: v.trim() })} maxLength={10} />
                <Field containerStyle={{ flex: 1 }} placeholder={tr('queue.to')} value={f.to} onChangeText={(v) => setFilter({ to: v.trim() })} maxLength={10} />
              </View>
            )}
            {/* сохранённые фильтры */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {saved.map((s) => (
                <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Chip icon="bookmark-outline" label={s.name} active={JSON.stringify(s.filter) === JSON.stringify(f)} onPress={() => setFilter(s.filter)} />
                  <IconButton icon="close" size={14} label={`${tr('close')}: ${s.name}`} onPress={() => setP({ savedFilters: saved.filter((x) => x.name !== s.name) })} style={{ width: 32, height: 32 }} />
                </View>
              ))}
              {saving ? (
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexGrow: 1 }}>
                  <Field containerStyle={{ flex: 1, minWidth: 140 }} placeholder={tr('queue.saveName')} value={saveName} onChangeText={setSaveName} onSubmitEditing={saveFilter} autoFocus maxLength={30} />
                  <Button size="sm" kind="primary" label="OK" onPress={saveFilter} />
                  <IconButton icon="close" label={tr('cancel')} onPress={() => setSaving(false)} />
                </View>
              ) : (
                <Button size="sm" kind="ghost" icon="bookmark-outline" label={tr('queue.save')} onPress={() => setSaving(true)} />
              )}
              {dirty && <Button size="sm" kind="ghost" icon="refresh" label={tr('queue.reset')} onPress={() => setFilter({ ...DEFAULT_FILTER, sort: f.sort })} />}
            </View>
          </Appear>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt v="small" muted style={{ flex: 1 }}>{tr('queue.found', { n: list.length })}</Txt>
          <Button size="sm" icon="document-outline" label={tr('queue.exportCsv')} onPress={() => doExport('csv')} disabled={exporting} accessibilityHint={tr('queue.exportHint')} />
          <Button size="sm" icon="grid-outline" label={tr('queue.exportXlsx')} onPress={() => doExport('xlsx')} disabled={exporting} accessibilityHint={tr('queue.exportHint')} />
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {loading && [0, 1, 2, 3].map((i) => <SkeletonCard key={i} lines={2} />)}
        {!loading && list.length === 0 && <Empty icon="file-tray-outline" title={tr('queue.empty')} />}
        {bp === 'phone' && list.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="swap-horizontal" size={14} color={t.textFaint} />
            <Txt v="tiny" faint>{tr('queue.swipeHint')}</Txt>
          </View>
        )}
        {list.map((tk, i) => {
          const row = <TicketRow tk={tk} selected={tk.id === selectedId} onPress={() => router.push(`/cases/${tk.id}`)} />;
          return (
            <Appear key={tk.id} delay={Math.min(i, 8) * 40}>
              {bp === 'phone' ? <SwipeRow tk={tk}>{row}</SwipeRow> : row}
            </Appear>
          );
        })}
      </ScrollView>
    </View>
  );
}
