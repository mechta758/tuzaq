// «О проекте»: реальные цифры только из context/03_survey_results.md (31 ответ, 02.12.2026),
// context/04_bot_evaluation.md и таблицы «Актуальность» в context/02_legal_concept.md — с источником.
// Ничего не досчитывать и не округлять «на глаз».
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';
import { Appear } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Button, Card, SectionTitle, Txt, type IconName } from '@/components/ui';
import { COURT_PRACTICE } from '@/lib/courtPractice';
import { usePrefs, useSession } from '@/lib/store';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';

function Stat({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 180, padding: 14, borderRadius: radius.md, backgroundColor: t.surfaceAlt, gap: 4 }}>
      <Txt v="h1" color={t.accent} mono>{value}</Txt>
      <Txt v="small">{label}</Txt>
    </View>
  );
}

// Таблица «Актуальность» из context/02_legal_concept.md: только строки, у которых в разделе «Источники»
// того же файла есть ссылка. Цифры — как в таблице.
// value/source, начинающиеся с «about.», — ключи словаря (в них есть слова, которые нужно переводить).
const RELEVANCE: { value: string; key: 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6'; source: string; url: string }[] = [
  { value: 'about.r1v', key: 'r1', source: 'Kapital.kz', url: 'https://kapital.kz/gosudarstvo/151957/kazhdoe-pyatoe-prestuplenie-v-kazahstane-internet-moshennichestvo.html' },
  { value: '57%', key: 'r2', source: 'Kapital.kz', url: 'https://kapital.kz/gosudarstvo/151957/kazhdoe-pyatoe-prestuplenie-v-kazahstane-internet-moshennichestvo.html' },
  { value: '2,3 / 1,4', key: 'r3', source: 'Kapital.kz', url: 'https://kapital.kz/gosudarstvo/151957/kazhdoe-pyatoe-prestuplenie-v-kazahstane-internet-moshennichestvo.html' },
  { value: '40%', key: 'r4', source: 'about.srcMvd', url: 'https://bizmedia.kz/2026-05-15-internet-moshennichestvo-v-kazahstane-snizilos-na-25/' },
  { value: 'about.r5v', key: 'r5', source: 'Bank.kz', url: 'https://bank.kz/news/finansy-news/chislo-ekonomicheskih-prestuplenij-v-kazahstane-vyroslo-v-26-raza/' },
  { value: '80 871', key: 'r6', source: 'about.srcNbrk', url: 'https://nationalbank.kz/ru/news/informacionnye-soobshcheniya/18571' },
];

function ExtLink({ label, url }: { label: string; url: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${url}`}
      onPress={() => Linking.openURL(url)}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', opacity: hovered ? 0.75 : 1 })}
    >
      <Txt v="tiny" w="semibold" color={t.accent} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
      <Ionicons name="open-outline" size={12} color={t.accent} />
    </Pressable>
  );
}

function Source({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 10 }}>
      <Ionicons name="document-attach-outline" size={14} color={t.textFaint} style={{ marginTop: 2 }} />
      <Txt v="tiny" faint style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

export default function About() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const setS = useSession((s) => s.set);
  const lang = usePrefs((s) => s.lang);
  const parts: { icon: IconName; key: 'p1' | 'p2' | 'p3' }[] = [
    { icon: 'chatbubble-ellipses-outline', key: 'p1' },
    { icon: 'sparkles-outline', key: 'p2' },
    { icon: 'desktop-outline', key: 'p3' },
  ];
  return (
    <Page max={1100}>
      <Appear>
        <Txt v="h1" accessibilityRole="header">{tr('about.title')}</Txt>
        <Txt muted style={{ maxWidth: 800 }}>{tr('about.lead')}</Txt>
      </Appear>
      <Appear delay={60}>
        <Card>
          <SectionTitle title={tr('about.parts')} icon="layers-outline" right={<Button size="sm" kind="ghost" icon="help-buoy-outline" label={tr('howItWorks')} onPress={() => setS({ tourOpen: true })} />} />
          <View style={{ flexDirection: bp === 'phone' ? 'column' : 'row', gap: 12 }}>
            {parts.map((p, i) => (
              <View key={p.key} style={{ flex: 1, gap: 8, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: t.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={p.icon} size={18} color={t.accent} />
                  </View>
                  <Txt w="bold" color={t.accent}>{i + 1}</Txt>
                </View>
                <Txt v="small">{tr(`about.${p.key}`)}</Txt>
              </View>
            ))}
          </View>
        </Card>
      </Appear>
      <Appear delay={120}>
        <Card>
          <SectionTitle title={tr('about.results')} icon="ribbon-outline" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Stat value="100%" label={tr('about.recall')} />
            <Stat value="2 / 14" label={tr('about.fp')} />
            <Stat value="92%" label={tr('about.schemeAcc')} />
          </View>
          <Source text={tr('about.evalSrc')} />
          <View style={{ height: 16 }} />
          <Txt w="semibold">{tr('about.survey')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
            <Stat value="97%" label={tr('about.clear')} />
            <Stat value="25 / 31" label={tr('about.wouldSend')} />
            <Stat value="+52" label={tr('about.nps')} />
            <Stat value="19 / 31" label={tr('about.offered')} />
            <Stat value="16 / 31" label={tr('about.notKnow')} />
            <Stat value="18 / 31" label={tr('about.wantKz')} />
          </View>
          <Source text={tr('about.surveySrc')} />
        </Card>
      </Appear>
      <Appear delay={150}>
        <Card>
          <SectionTitle title={tr('about.relevance')} icon="trending-up-outline" sub={tr('about.relevanceSub')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {RELEVANCE.map((r) => (
              <View key={r.key} style={{ flexGrow: 1, flexBasis: 220, padding: 14, borderRadius: radius.md, backgroundColor: t.surfaceAlt, gap: 6 }}>
                <Txt v="h1" color={t.accent} mono>{r.value.startsWith('about.') ? tr(r.value as never) : r.value}</Txt>
                <Txt v="small" style={{ flex: 1 }}>{tr(`about.${r.key}`)}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  <Txt v="tiny" faint>{tr('about.source')}:</Txt>
                  <ExtLink label={r.source.startsWith('about.') ? tr(r.source as never) : r.source} url={r.url} />
                </View>
              </View>
            ))}
          </View>
        </Card>
      </Appear>
      <Appear delay={180}>
        <Card style={{ gap: 10 }}>
          <SectionTitle title={tr('about.legal')} icon="scale-outline" />
          <Txt v="small">{tr('about.legalText')}</Txt>
          <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, borderLeftWidth: 4, borderLeftColor: t.accent, backgroundColor: t.surfaceAlt }}>
            <Ionicons name="shield-checkmark-outline" size={18} color={t.accent} />
            <Txt v="small" w="medium" style={{ flex: 1 }}>{tr('about.noProvocation')}</Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: t.accentSoft }}>
            <Ionicons name="hardware-chip-outline" size={18} color={t.accent} />
            <Txt v="small" style={{ flex: 1 }}>{tr('about.ai')}</Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: t.neutralSoft }}>
            <Ionicons name="school-outline" size={18} color={t.textMuted} />
            <Txt v="small" style={{ flex: 1 }}>{tr('about.disclaimer')}</Txt>
          </View>
        </Card>
      </Appear>
      {/* блок показываем, только если команда добавила хотя бы одну проверенную ссылку */}
      {COURT_PRACTICE.length > 0 && (
        <Appear delay={220}>
          <Card style={{ gap: 10 }}>
            <SectionTitle title={tr('about.court')} icon="library-outline" sub={tr('about.courtSub')} />
            <View style={{ gap: 10 }}>
              {COURT_PRACTICE.map((c) => (
                <View key={c.url} style={{ gap: 4, padding: 12, borderRadius: radius.md, backgroundColor: t.surfaceAlt }}>
                  <Txt v="small" w="semibold">{c.title[lang]}</Txt>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <ExtLink label={c.source[lang]} url={c.url} />
                    {c.date ? <Txt v="tiny" faint mono>{c.date.split('-').reverse().join('.')}</Txt> : null}
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </Appear>
      )}
    </Page>
  );
}
