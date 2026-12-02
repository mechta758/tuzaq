// Живая переписка агента: пузыри, «печатает…», эффект печати новых сообщений,
// подсветка реквизитов прямо в тексте (клик — в «доказательства»). Карты — только маской.
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { antifraudText } from '@/lib/export';
import { launchModeOf } from '@/lib/launch';
import { toast } from '@/lib/feedback';
import { fmtTime } from '@/lib/format';
import { useLabels } from '@/lib/hooks';
import { splitRequisites, type Segment } from '@/lib/requisites';
import { usePrefs } from '@/lib/store';
import { font, radius, REQ_ICON, reqColor, useMotion, useScale, useTheme } from '@/lib/theme';
import type { Message, ReqKey, TicketDetail } from '@/lib/types';
import { ReqChip } from './common';
import { useTypewriter } from './motion';
import { Button, Card, Empty, IconButton, PulseDot, SectionTitle, Txt, type IconName } from './ui';

// какие сообщения уже показаны (чтобы печатать только новые)
const seen = new Set<number>();

function useAddEvidence(ticketId: number) {
  const { t } = useTranslation();
  const add = usePrefs((s) => s.addEvidence);
  return (kind: ReqKey, value: string, msgId?: number) => {
    const ok = add(ticketId, { kind, value, msgId, added: new Date().toISOString() });
    toast(ok ? `${t('chat.added')}: ${value}` : t('chat.already'), ok ? 'success' : 'info');
  };
}

export function RichText({ text, onPick, count, color, big }: { text: string; onPick?: (kind: ReqKey, value: string) => void; count?: number; color?: string; big?: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const scale = useScale();
  const segs = useMemo(() => splitRequisites(text), [text]);
  // обрезаем по количеству символов (эффект печати); счёт по показываемому тексту
  let left = count ?? Infinity;
  const shown: Segment[] = [];
  for (const s of segs) {
    if (left <= 0) break;
    shown.push(left >= s.text.length ? s : { ...s, text: s.text.slice(0, left) });
    left -= s.text.length;
  }
  const size = (big ? 16.5 : 14.5) * scale;
  return (
    <Text style={{ fontFamily: font.regular, fontSize: size, lineHeight: size * 1.45, color: color ?? t.text }}>
      {shown.map((s, i) =>
        s.kind ? (
          <Text
            key={i}
            onPress={onPick ? () => onPick(s.kind as ReqKey, s.value as string) : undefined}
            accessibilityRole={onPick ? 'button' : undefined}
            accessibilityLabel={`${tr(`reqOne.${s.kind}`)}: ${s.text}`}
            style={{
              fontFamily: font.semibold,
              backgroundColor: t.mode === 'light' ? '#FFF4C2' : '#3A3216',
              color: t.mode === 'light' ? '#3D2E00' : '#FFE69A',
              borderRadius: 4,
              textDecorationLine: 'underline',
              textDecorationColor: reqColor(t, s.kind),
              textDecorationStyle: 'solid',
              ...(onPick ? { cursor: 'pointer' } : {}),
            } as object}
          >
            {s.text}
          </Text>
        ) : (
          <Text key={i}>{s.text}</Text>
        ),
      )}
    </Text>
  );
}

function Bubble({ m, animate, onPick }: { m: Message; animate: boolean; onPick: (kind: ReqKey, value: string) => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const motion = useMotion();
  const presentation = usePrefs((s) => s.presentation);
  const agent = m.role === 'agent';
  const shownLen = useMemo(() => splitRequisites(m.text).reduce((n, s) => n + s.text.length, 0), [m.text]);
  const { count } = useTypewriter('x'.repeat(shownLen), animate, agent ? 60 : 90);
  return (
    <Animated.View entering={animate && motion ? FadeInUp.duration(260) : undefined} style={{ alignItems: agent ? 'flex-end' : 'flex-start' }}>
      <View style={{ maxWidth: '86%', gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: agent ? 'flex-end' : 'flex-start' }}>
          <Ionicons name={agent ? 'sparkles' : 'person-circle-outline'} size={14} color={agent ? t.accent : t.textMuted} />
          <Txt v="tiny" w="semibold" color={agent ? t.accent : t.textMuted}>{agent ? tr('chat.agent') : tr('chat.peer')}</Txt>
          {!presentation && <Txt v="tiny" faint>{fmtTime(m.ts)}</Txt>}
        </View>
        <View
          style={{
            backgroundColor: agent ? t.agentBubble : t.peerBubble, borderWidth: 1, borderColor: agent ? 'transparent' : t.border,
            paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16,
            borderBottomRightRadius: agent ? 4 : 16, borderBottomLeftRadius: agent ? 16 : 4,
          }}
        >
          <RichText text={m.text} onPick={onPick} count={count} big={presentation} />
        </View>
      </View>
    </Animated.View>
  );
}

function TypingDots() {
  const t = useTheme();
  const motion = useMotion();
  const dots = [useSharedValue(0.3), useSharedValue(0.3), useSharedValue(0.3)];
  useEffect(() => {
    if (!motion) return;
    dots.forEach((d, i) => {
      d.value = withDelay(i * 160, withRepeat(withSequence(withTiming(1, { duration: 360 }), withTiming(0.3, { duration: 360 })), -1));
    });
  }, [motion]); // eslint-disable-line react-hooks/exhaustive-deps
  const s0 = useAnimatedStyle(() => ({ opacity: dots[0].value }));
  const s1 = useAnimatedStyle(() => ({ opacity: dots[1].value }));
  const s2 = useAnimatedStyle(() => ({ opacity: dots[2].value }));
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {[s0, s1, s2].map((s, i) => (
        <Animated.View key={i} style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: t.accent }, s]} />
      ))}
    </View>
  );
}

export function LiveChat({ detail, fill }: { detail: TicketDetail; fill?: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { ticket, messages, case: c } = detail;
  const pick = useAddEvidence(ticket.id);
  const live = !!c;
  const firstRender = useRef(true);
  const fresh = useMemo(() => {
    const out = new Set<number>();
    for (const m of messages) {
      if (!seen.has(m.id)) {
        if (!firstRender.current) out.add(m.id);
        seen.add(m.id);
      }
    }
    firstRender.current = false;
    return out;
  }, [messages]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [messages.length, c?.typing]);

  const turns = messages.filter((m) => m.role === 'scammer').length;
  const notStarted = ticket.status === 'new' || ticket.status === 'rejected';
  // режим «Ожидание»: агент запущен, но первым должен написать собеседник
  const waitingFirst = live && ticket.status === 'in_work' && launchModeOf(detail.audit) === 'wait';

  return (
    <Card pad={0} style={{ flex: fill ? 1 : undefined, overflow: 'hidden', minHeight: fill ? 0 : 360 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border, backgroundColor: t.surfaceAlt }}>
        <Ionicons name="chatbubbles-outline" size={18} color={t.accent} />
        <View style={{ flex: 1 }}>
          <Txt v="h3">{tr('chat.title')}</Txt>
          <Txt v="tiny" faint>{tr('chat.turns', { n: turns })}{c ? ` · ${c.actor}` : ''}</Txt>
        </View>
        {live ? (
          <View accessibilityLabel={tr('chat.live')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: t.dangerSoft }}>
            <PulseDot color={t.danger} size={8} />
            <Txt v="tiny" w="bold" color={t.danger}>{tr('chat.live')}</Txt>
          </View>
        ) : messages.length > 0 ? (
          <Txt v="tiny" faint>{tr('chat.ended')}</Txt>
        ) : null}
      </View>
      <ScrollView ref={scroll} style={{ flex: 1, minHeight: fill ? 0 : 260, maxHeight: fill ? undefined : 520 }} contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}>
        {messages.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            {waitingFirst ? (
              <Empty icon="hourglass-outline" title={tr('chat.waitFirst')} hint={tr('chat.waitFirstHint')} />
            ) : (
              <Empty icon={notStarted ? 'pause-circle-outline' : 'hourglass-outline'} title={notStarted ? tr('chat.notStarted') : tr('chat.empty')} hint={notStarted ? undefined : tr('chat.hint')} />
            )}
          </View>
        ) : (
          messages.map((m) => <Bubble key={m.id} m={m} animate={fresh.has(m.id)} onPick={(k, v) => pick(k, v, m.id)} />)
        )}
        {live && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: c?.typing ? 'flex-end' : 'flex-start', paddingVertical: 4 }}>
            {c?.typing ? <TypingDots /> : <Ionicons name="time-outline" size={14} color={t.textFaint} />}
            <Txt v="small" faint>{c?.typing ? tr('chat.typing') : tr('chat.waiting')}</Txt>
          </View>
        )}
      </ScrollView>
      {messages.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.border, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Ionicons name="color-wand-outline" size={14} color={t.textFaint} />
          <Txt v="tiny" faint style={{ flex: 1 }}>{tr('chat.hint')}</Txt>
        </View>
      )}
    </Card>
  );
}

/** «Скопировать реквизиты для запроса в Антифрод-центр»: отчёт + отмеченные доказательства. */
export function useCopyAntifraud(detail: TicketDetail) {
  const { t: tr } = useTranslation();
  const { scheme } = useLabels();
  const id = detail.ticket.id;
  const list = usePrefs((s) => s.evidence[id]) ?? [];
  const canCopy = list.length > 0 || !!detail.ticket.report_data;
  const copy = async () => {
    await Clipboard.setStringAsync(antifraudText(id, detail.ticket.report_data, list, tr as never, scheme));
    toast(tr('report.copied'), 'success');
  };
  return { copy, canCopy };
}

export function EvidencePanel({ detail }: { detail: TicketDetail }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const id = detail.ticket.id;
  const list = usePrefs((s) => s.evidence[id]) ?? [];
  const remove = usePrefs((s) => s.removeEvidence);
  const { copy } = useCopyAntifraud(detail);
  return (
    <Card>
      <SectionTitle title={tr('chat.evidence')} icon="briefcase-outline" right={list.length ? <Txt v="small" muted mono>{list.length}</Txt> : undefined} />
      {list.length === 0 ? (
        <Txt v="small" muted>{tr('chat.evidenceEmpty')}</Txt>
      ) : (
        <View style={{ gap: 6 }}>
          {list.map((e) => (
            <View key={e.value} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name={REQ_ICON[e.kind] as IconName} size={16} color={reqColor(t, e.kind)} />
              <View style={{ flex: 1 }}>
                <Txt v="tiny" faint>{tr(`reqOne.${e.kind}`)}</Txt>
                <Txt v="small" w="semibold" mono>{e.value}</Txt>
              </View>
              <IconButton icon="trash-outline" size={16} label={`${tr('chat.remove')}: ${e.value}`} onPress={() => remove(id, e.value)} />
            </View>
          ))}
        </View>
      )}
      {(list.length > 0 || detail.ticket.report_data) && (
        <View style={{ marginTop: 12 }}>
          <Button full icon="copy-outline" label={tr('report.copy')} onPress={copy} />
        </View>
      )}
    </Card>
  );
}

export { ReqChip };
