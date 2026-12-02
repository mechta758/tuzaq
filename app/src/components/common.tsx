import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { fmtDateTime, relative } from '@/lib/format';
import { parseLaunch } from '@/lib/launch';
import { useLabels } from '@/lib/hooks';
import { usePrefs, useSession } from '@/lib/store';
import { radius, REQ_ICON, reqColor, statusColor, useTheme } from '@/lib/theme';
import type { AuditRow, ReqKey, TicketShort } from '@/lib/types';
import { PulseDot, StatusBadge, Txt, VerdictBadge, type IconName } from './ui';

export const AUDIT_ICON: Record<string, IconName> = {
  ticket_created: 'mail-unread-outline',
  launched: 'play-circle-outline',
  consent: 'shield-checkmark-outline',
  rejected: 'close-circle-outline',
  report: 'document-text-outline',
  stopped: 'stop-circle-outline',
  actor_registered: 'person-add-outline',
  login: 'log-in-outline',
  export: 'download-outline',
};

export function useWhoLabel() {
  const { t } = useTranslation();
  return useCallback(
    (who: string) => {
      if (who === 'citizen') return t('who.citizen');
      if (who === 'panel') return t('who.panel');
      if (who === 'actor') return t('who.actor');
      if (who.startsWith('tg:')) return `${t('who.tg')}: ${who.slice(3)}`;
      return who; // имя оператора из входа
    },
    [t],
  );
}

/** launched.detail «имя · режим» → «имя · режим на языке интерфейса» (раздел 12). */
export function useLaunchDetail() {
  const { t } = useTranslation();
  return useCallback(
    (detail: string) => {
      const { actor, mode } = parseLaunch(detail);
      return mode ? `${actor} · ${t(`launchMode.${mode}`)}` : actor;
    },
    [t],
  );
}

export function useAuditText() {
  const { t } = useTranslation();
  const { scheme } = useLabels();
  const launchDetail = useLaunchDetail();
  return useCallback(
    (a: AuditRow) => {
      const base = t(`actions.${a.action}`, { defaultValue: a.action });
      if (a.action === 'ticket_created' && a.detail) return `${base} · ${scheme(a.detail)}`;
      if (a.action === 'consent' && a.detail) return t('timeline.consent', { d: a.detail });
      if (a.action === 'report' && a.detail) return `${base} · ${t('queue.reqN', { n: a.detail })}`;
      if (a.action === 'launched' && a.detail) return `${base} → ${launchDetail(a.detail)}`;
      if (a.action === 'export' && a.detail) return `${base} · ${a.detail.toUpperCase()}`;
      return a.detail && a.action !== 'actor_registered' ? `${base} · ${a.detail}` : a.detail ? `${base}: ${a.detail}` : base;
    },
    [t, scheme, launchDetail],
  );
}

export function AuditItem({ a, now, onOpen }: { a: AuditRow; now: Date; onOpen?: (id: number) => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const lang = usePrefs((s) => s.lang);
  const who = useWhoLabel();
  const text = useAuditText();
  const danger = a.action === 'stopped' || a.action === 'rejected';
  return (
    <Pressable
      disabled={!a.ticket_id || !onOpen}
      onPress={() => a.ticket_id && onOpen?.(a.ticket_id)}
      accessibilityRole={a.ticket_id ? 'link' : undefined}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({ flexDirection: 'row', gap: 12, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.md, backgroundColor: hovered ? t.surfaceAlt : 'transparent' })}
    >
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: danger ? t.dangerSoft : t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={AUDIT_ICON[a.action] ?? 'ellipse-outline'} size={16} color={danger ? t.danger : t.accent} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt v="small" w="medium">{text(a)}</Txt>
        <Txt v="tiny" faint>
          {who(a.who)}
          {a.ticket_id ? ` · ${tr('ticketN', { id: a.ticket_id })}` : ''} · {relative(a.ts, now, lang)}
        </Txt>
      </View>
      <Txt v="tiny" faint accessibilityLabel={fmtDateTime(a.ts, lang)}>{fmtDateTime(a.ts, lang).split(', ')[1]}</Txt>
    </Pressable>
  );
}

export function ReqChip({ kind, value, onPress, active }: { kind: ReqKey; value: string; onPress?: () => void; active?: boolean }) {
  const t = useTheme();
  const c = reqColor(t, kind);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill,
        borderWidth: 1, borderColor: c, backgroundColor: active || hovered ? t.surfaceSunk : t.surface, alignSelf: 'flex-start',
      })}
    >
      <Ionicons name={REQ_ICON[kind] as IconName} size={14} color={c} />
      <Txt v="small" w="medium" mono>{value}</Txt>
    </Pressable>
  );
}

/** Строка заявки (очередь, главная). */
export function TicketRow({ tk, selected, onPress, compact }: { tk: TicketShort; selected?: boolean; onPress: () => void; compact?: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { scheme } = useLabels();
  const lang = usePrefs((s) => s.lang);
  const fresh = useSession((s) => s.freshIds.includes(tk.id));
  const sc = statusColor(t, tk.status);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${tr('ticketN', { id: tk.id })}, ${scheme(tk.scheme)}, ${tr(`status.${tk.status}`)}`}
      onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        padding: compact ? 10 : 12, borderRadius: radius.md, borderWidth: 1, gap: 6,
        borderColor: selected ? t.accent : fresh ? t.accent : t.border,
        backgroundColor: selected ? t.accentSoft : hovered ? t.surfaceAlt : t.surface,
      })}
    >
      <View style={{ position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: sc.fg }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {fresh && <PulseDot color={t.accent} size={9} />}
        <Txt v="small" w="bold">{tr('ticketN', { id: tk.id })}</Txt>
        <Txt v="tiny" faint style={{ flex: 1 }}>{fmtDateTime(tk.created, lang)}</Txt>
        <StatusBadge status={tk.status} />
      </View>
      <Txt v="small" w="semibold" numberOfLines={2}>{scheme(tk.scheme)}</Txt>
      {!compact && <Txt v="small" muted numberOfLines={2}>{tk.preview}</Txt>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <VerdictBadge verdict={tk.verdict} />
        {tk.contacts.slice(0, 2).map((c) => (
          <Txt key={c} v="tiny" w="medium" color={t.accent}>{c}</Txt>
        ))}
        {tk.requisites > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 'auto' }}>
            <Ionicons name="finger-print-outline" size={13} color={t.textMuted} />
            <Txt v="tiny" muted>{tr('queue.reqN', { n: tk.requisites })}</Txt>
          </View>
        )}
      </View>
    </Pressable>
  );
}
