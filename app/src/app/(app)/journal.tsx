// Журнал действий: кто, что, когда, по какой заявке. Фильтры по участнику и действию, экспорт CSV.
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AUDIT_ICON, AuditItem, useAuditText, useWhoLabel } from '@/components/common';
import { Appear } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Button, Card, Empty, Select, SkeletonCard, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { exportAudit } from '@/lib/export';
import { fmtFull } from '@/lib/format';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';

export default function Journal() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const whoLabel = useWhoLabel();
  const text = useAuditText();
  const { data, isLoading } = useQuery({ queryKey: ['audit'], queryFn: () => api.audit(2000), refetchInterval: 5000 });
  const [who, setWho] = useState('all');
  const [action, setAction] = useState('all');

  const rows = useMemo(() => (data?.audit ?? []).filter((a) => (who === 'all' || a.who === who) && (action === 'all' || a.action === action)), [data, who, action]);
  const whos = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of data?.audit ?? []) m.set(a.who, (m.get(a.who) ?? 0) + 1);
    return [...m.entries()];
  }, [data]);
  const actions = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of data?.audit ?? []) m.set(a.action, (m.get(a.action) ?? 0) + 1);
    return [...m.entries()];
  }, [data]);

  const doExport = async () => {
    await exportAudit(rows, tr as never, whoLabel);
  };

  const now = new Date();
  return (
    <Page max={1280}>
      <Appear>
        <Txt v="h1" accessibilityRole="header">{tr('journal.title')}</Txt>
        <Txt muted>{tr('journal.subtitle')}</Txt>
      </Appear>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Select label={tr('journal.who')} icon="person-outline" value={who} onChange={setWho} options={[{ value: 'all', label: tr('journal.allWho'), count: data?.audit.length }, ...whos.map(([w, n]) => ({ value: w, label: whoLabel(w), count: n }))]} />
          <Select label={tr('journal.action')} icon="flash-outline" value={action} onChange={setAction} options={[{ value: 'all', label: tr('journal.allActions'), count: data?.audit.length }, ...actions.map(([a, n]) => ({ value: a, label: tr(`actions.${a}`, { defaultValue: a }), count: n }))]} />
          <View style={{ flex: 1 }} />
          <Txt v="small" muted>{tr('queue.found', { n: rows.length })}</Txt>
          <Button size="sm" icon="download-outline" label={tr('journal.export')} onPress={doExport} disabled={!rows.length} />
        </View>
        {isLoading && <SkeletonCard lines={8} />}
        {!isLoading && rows.length === 0 && <Empty icon="reader-outline" title={tr('journal.empty')} />}
        {bp === 'phone' ? (
          <View style={{ gap: 2 }}>
            {rows.slice(0, 300).map((a) => <AuditItem key={a.id} a={a} now={now} onOpen={(id) => router.push(`/cases/${id}`)} />)}
          </View>
        ) : (
          rows.length > 0 && (
            <View accessibilityRole="table" style={{ borderWidth: 1, borderColor: t.border, borderRadius: radius.md, overflow: 'hidden' }}>
              <View accessibilityRole="row" style={{ flexDirection: 'row', backgroundColor: t.surfaceSunk, paddingHorizontal: 12, paddingVertical: 10, gap: 12 }}>
                <Txt v="small" w="semibold" style={{ width: 130 }}>{tr('journal.time')}</Txt>
                <Txt v="small" w="semibold" style={{ width: 190 }}>{tr('journal.who')}</Txt>
                <Txt v="small" w="semibold" style={{ flex: 1 }}>{tr('journal.action')}</Txt>
                <Txt v="small" w="semibold" style={{ width: 90 }}>{tr('journal.ticket')}</Txt>
              </View>
              {rows.slice(0, 500).map((a, i) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="row"
                  disabled={!a.ticket_id}
                  onPress={() => a.ticket_id && router.push(`/cases/${a.ticket_id}`)}
                  style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 9,
                    borderTopWidth: 1, borderTopColor: t.border, backgroundColor: hovered ? t.surfaceAlt : i % 2 ? t.surface : t.bg,
                  })}
                >
                  <Txt v="small" mono style={{ width: 130 }} accessibilityLabel={fmtFull(a.ts)}>{fmtFull(a.ts)}</Txt>
                  <Txt v="small" style={{ width: 190 }} numberOfLines={2}>{whoLabel(a.who)}</Txt>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name={AUDIT_ICON[a.action] ?? 'ellipse-outline'} size={16} color={a.action === 'stopped' || a.action === 'rejected' ? t.danger : t.accent} />
                    <Txt v="small" style={{ flex: 1 }}>{text(a)}</Txt>
                  </View>
                  <Txt v="small" w="semibold" color={a.ticket_id ? t.accent : t.textFaint} style={{ width: 90 }}>{a.ticket_id ? `№${a.ticket_id}` : '—'}</Txt>
                </Pressable>
              ))}
            </View>
          )
        )}
      </Card>
    </Page>
  );
}
