// Рабочее место оператора: ≥1280 — очередь | дело | живая панель; 768–1279 — очередь | дело; <768 — один экран.
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useAppState, useTicket } from '@/lib/hooks';
import { usePrefs, useSession } from '@/lib/store';
import { useBreakpoint, useTheme } from '@/lib/theme';
import { CaseView } from './CaseView';
import { EvidencePanel, LiveChat } from './LiveChat';
import { QueuePanel } from './Queue';
import { Button, Card, Empty, SectionTitle, SkeletonCard, Txt } from './ui';

function CaseColumn({ id, split }: { id: number; split: boolean }) {
  const { t: tr } = useTranslation();
  const { data, isLoading, error } = useTicket(id);
  // открытая заявка больше не «новая» для пульса
  useEffect(() => {
    const s = useSession.getState();
    if (s.freshIds.includes(id)) s.set({ freshIds: s.freshIds.filter((x) => x !== id) });
  }, [id]);
  if (isLoading) {
    return (
      <View style={{ padding: 20, gap: 14 }}>
        <SkeletonCard lines={1} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </View>
    );
  }
  if (error || !data) return <Empty icon="alert-circle-outline" title={tr('case.notFound')} />;
  return <CaseView key={id} d={data} split={split} />;
}

function LivePanel({ id }: { id: number | null }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { data } = useTicket(id);
  const state = useAppState();
  if (id == null || !data) {
    const active = state.data?.active ?? [];
    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Card>
          <SectionTitle title={tr('home.active')} icon="radio-outline" />
          {active.length === 0 ? (
            <Txt v="small" muted>{tr('home.activeEmpty')}</Txt>
          ) : (
            active.map((c) => (
              <Button key={c.ticket_id} full icon="radio-outline" label={`${tr('caseN', { id: c.ticket_id })} · ${tr('home.turns', { n: c.turns })}`} onPress={() => router.push(`/cases/${c.ticket_id}`)} style={{ justifyContent: 'flex-start', borderColor: t.warning, marginBottom: 6 }} />
            ))
          )}
        </Card>
      </ScrollView>
    );
  }
  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <View style={{ flex: 1, minHeight: 0 }}>
        <LiveChat detail={data} fill />
      </View>
      <ScrollView style={{ maxHeight: '38%', flexGrow: 0 }}>
        <EvidencePanel detail={data} />
      </ScrollView>
    </View>
  );
}

export function Workspace({ id }: { id: number | null }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const presentation = usePrefs((s) => s.presentation);
  const { width } = useWindowDimensions();

  if (bp === 'phone') {
    if (id == null) return <QueuePanel selectedId={null} />;
    return (
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 8, paddingTop: 6, backgroundColor: t.bg }}>
          <Button kind="ghost" size="sm" icon="arrow-back" label={tr('case.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/cases'))} />
        </View>
        <CaseColumn id={id} split={false} />
      </View>
    );
  }

  // ≥1280 — три колонки; 768–1279 (в т. ч. 1150) — очередь | дело, переписка — вкладкой внутри дела.
  // Очередь всегда не уже 360 px, чтобы чипы и подписи не обрезались.
  const desktop = bp === 'desktop';
  const big = presentation && desktop;
  const liveW = big ? (width < 1600 ? 440 : 520) : width < 1440 ? 380 : 420;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: 360, borderRightWidth: 1, borderRightColor: t.border, backgroundColor: t.surfaceAlt }}>
        <QueuePanel selectedId={id} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {id == null ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Empty icon="document-text-outline" title={tr('case.choose')} hint={tr('case.chooseHint')} />
          </View>
        ) : (
          <CaseColumn id={id} split={desktop} />
        )}
      </View>
      {desktop && (
        <View style={{ width: liveW, borderLeftWidth: 1, borderLeftColor: t.border, backgroundColor: t.surfaceAlt }}>
          <LivePanel id={id} />
        </View>
      )}
    </View>
  );
}
