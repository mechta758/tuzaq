// «Справочник схем»: тексты бота из backend/schemes.py (GET /api/schemes) + сколько заявок по схеме сейчас
// (/api/state). Карточки компактные — в опросе просили «меньше текста». Открывается и кликом по схеме в деле.
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Appear } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Badge, Button, Card, Empty, Field, SkeletonCard, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAppState } from '@/lib/hooks';
import { SCHEME_TEXTS_KZ } from '@/lib/schemeTextsKz';
import { DEFAULT_FILTER, usePrefs } from '@/lib/store';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';
import type { SchemeInfo } from '@/lib/types';

/** Текст схемы на выбранном языке; для KZ — перевод из schemeTextsKz.ts, иначе русский оригинал. */
function useSchemeText(s: SchemeInfo) {
  const lang = usePrefs((p) => p.lang);
  const kz = lang === 'kz' ? SCHEME_TEXTS_KZ[s.id] : undefined;
  return {
    label: lang === 'kz' ? s.label.kz : s.label.ru,
    hint: kz?.hint ?? s.hint,
    what: kz?.what ?? s.what,
    do: kz?.do ?? s.do,
    // статья: на казахском — только если перевод есть в schemes.py (law_kz), иначе русский оригинал с пометкой
    law: lang === 'kz' && s.law_kz ? s.law_kz : s.law,
    ruFallback: lang === 'kz' && (!kz?.what || !kz?.do),
    lawRu: lang === 'kz' && !!s.law && !s.law_kz,
  };
}

function Row({ s, count, on, onPress }: { s: SchemeInfo; count: number; on: boolean; onPress: () => void }) {
  const t = useTheme();
  const { label } = useSchemeText(s);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${label}: ${count}`}
      onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8,
        borderRadius: radius.md, borderWidth: 1, borderColor: on ? t.accent : 'transparent',
        backgroundColor: on ? t.accentSoft : hovered ? t.surfaceAlt : 'transparent',
      })}
    >
      <Ionicons name={s.law ? 'shield-half-outline' : 'git-branch-outline'} size={16} color={on ? t.accent : t.textMuted} />
      <Txt v="small" w={on ? 'semibold' : 'medium'} style={{ flex: 1 }}>{label}</Txt>
      <View style={{ minWidth: 28, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: count ? t.accent : t.surfaceSunk, alignItems: 'center' }}>
        <Txt v="tiny" w="bold" mono color={count ? (t.mode === 'light' ? '#FFFFFF' : '#0A1120') : t.textMuted}>{count}</Txt>
      </View>
    </Pressable>
  );
}

function Detail({ s, count }: { s: SchemeInfo; count: number }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const x = useSchemeText(s);
  const showInQueue = () => {
    usePrefs.getState().setFilter({ ...DEFAULT_FILTER, scheme: s.id });
    router.push('/cases');
  };
  return (
    <Appear key={s.id} dir="fade">
      <Card style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <Txt v="h2" accessibilityRole="header">{x.label}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Badge label={tr('schemes.count', { n: count })} fg={count ? t.accent : t.textMuted} bg={count ? t.accentSoft : t.neutralSoft} icon="file-tray-full-outline" />
            {count > 0 && <Button size="sm" kind="ghost" icon="arrow-forward" label={tr('schemes.inQueue')} onPress={showInQueue} />}
          </View>
        </View>
        <Section icon="alert-circle-outline" title={tr('schemes.signs')} text={x.hint} />
        <Section icon="eye-outline" title={tr('schemes.what')} text={x.what} />
        {x.do.length > 0 && (
          <View style={{ gap: 6 }}>
            <SectionHead icon="checkmark-done-outline" title={tr('schemes.do')} />
            {x.do.map((d, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                <Txt v="small" w="bold" color={t.accent} mono>{i + 1}.</Txt>
                <Txt v="small" style={{ flex: 1 }}>{d}</Txt>
              </View>
            ))}
          </View>
        )}
        <View style={{ gap: 6, padding: 12, borderRadius: radius.md, backgroundColor: x.law ? t.accentSoft : t.surfaceAlt }}>
          <SectionHead icon="scale-outline" title={tr('schemes.law')} />
          <Txt v="small" muted={!x.law}>{x.law ?? tr('schemes.noLaw')}</Txt>
          {x.lawRu && <Txt v="tiny" faint>{tr('schemes.lawRu')}</Txt>}
        </View>
        <Txt v="tiny" faint>{x.ruFallback ? tr('schemes.ruFallback') : tr('schemes.source')}</Txt>
      </Card>
    </Appear>
  );
}

function SectionHead({ icon, title }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={15} color={t.accent} />
      <Txt v="small" w="semibold">{title}</Txt>
    </View>
  );
}

function Section({ icon, title, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; text: string }) {
  if (!text) return null;
  return (
    <View style={{ gap: 4 }}>
      <SectionHead icon={icon} title={title} />
      <Txt v="small">{text}</Txt>
    </View>
  );
}

export default function Schemes() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const lang = usePrefs((p) => p.lang);
  const params = useLocalSearchParams<{ id?: string }>();
  const { data, isLoading } = useQuery({ queryKey: ['schemes'], queryFn: api.schemes, staleTime: Infinity });
  const state = useAppState();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const counts = useMemo(() => new Map(state.data?.stats.by_scheme ?? []), [state.data]);
  const list = useMemo(() => {
    const all = data?.schemes ?? [];
    const needle = q.trim().toLowerCase();
    const filtered = needle
      ? all.filter((s) => [s.label.ru, s.label.kz, s.hint, SCHEME_TEXTS_KZ[s.id]?.hint ?? ''].some((x) => x.toLowerCase().includes(needle)))
      : all;
    // сначала схемы с заявками (по убыванию), дальше — в порядке бота
    return [...filtered].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  }, [data, q, counts]);

  if (isLoading || !data) return <Page><SkeletonCard lines={8} /></Page>;
  const phone = bp === 'phone';
  // широкий экран: всегда выбрана одна схема; телефон: раскрыта одна или ни одной (повторный тап сворачивает)
  const selId = picked !== null ? picked : params.id ?? (phone ? '' : list[0]?.id ?? '');
  const sel = data.schemes.find((s) => s.id === selId) ?? (phone ? undefined : list[0]);

  return (
    <Page max={1200}>
      <Appear>
        <Txt v="h1" accessibilityRole="header">{tr('schemes.title')}</Txt>
        <Txt muted>{tr('schemes.subtitle')}</Txt>
      </Appear>
      <View style={{ flexDirection: phone ? 'column' : 'row', gap: 18, alignItems: 'flex-start' }}>
        <Card pad={10} style={{ width: phone ? '100%' : 380, gap: 8 }}>
          <Field icon="search" placeholder={tr('schemes.search')} value={q} onChangeText={setQ} accessibilityLabel={tr('schemes.search')} />
          {list.length === 0 ? (
            <Empty icon="search-outline" title={tr('schemes.notFound')} />
          ) : (
            <View style={{ gap: 2 }}>
              {list.map((s) => (
                <React.Fragment key={s.id}>
                  <Row s={s} count={counts.get(s.id) ?? 0} on={sel?.id === s.id} onPress={() => setPicked(phone && sel?.id === s.id ? '' : s.id)} />
                  {/* на телефоне карточка раскрывается под выбранной строкой */}
                  {phone && sel?.id === s.id && (
                    <View style={{ paddingVertical: 6 }}><Detail s={s} count={counts.get(s.id) ?? 0} /></View>
                  )}
                </React.Fragment>
              ))}
            </View>
          )}
        </Card>
        {!phone && sel && (
          <View style={{ flex: 1, minWidth: 0 }}>
            <Detail s={sel} count={counts.get(sel.id) ?? 0} />
          </View>
        )}
      </View>
      {lang === 'kz' && <Txt v="tiny" faint>{tr('schemes.kzNote')}</Txt>}
    </Page>
  );
}
