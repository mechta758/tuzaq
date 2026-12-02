// Оболочка: шапка в госстилистике (без госсимволов), навигация, наблюдение за новыми заявками, горячие клавиши.
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { toast } from '@/lib/feedback';
import { useAppState, useCaseActions, useLabels } from '@/lib/hooks';
import { chime } from '@/lib/sound';
import { usePrefs, useSession } from '@/lib/store';
import { radius, useBreakpoint, useMotion, useTheme } from '@/lib/theme';
import { LogoMark } from './Logo';
import { CommandPalette, ConfirmHost, Toasts, Tour } from './Overlays';
import { Badge, IconButton, Txt, type IconName } from './ui';

export const NAV: { key: 'home' | 'cases' | 'analytics' | 'graph' | 'schemes' | 'journal' | 'about'; href: string; icon: IconName; iconOn: IconName }[] = [
  { key: 'home', href: '/', icon: 'speedometer-outline', iconOn: 'speedometer' },
  { key: 'cases', href: '/cases', icon: 'file-tray-full-outline', iconOn: 'file-tray-full' },
  { key: 'analytics', href: '/analytics', icon: 'bar-chart-outline', iconOn: 'bar-chart' },
  { key: 'graph', href: '/graph', icon: 'git-network-outline', iconOn: 'git-network' },
  { key: 'schemes', href: '/schemes', icon: 'library-outline', iconOn: 'library' },
  { key: 'journal', href: '/journal', icon: 'reader-outline', iconOn: 'reader' },
  { key: 'about', href: '/about', icon: 'information-circle-outline', iconOn: 'information-circle' },
];

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
}

export function LangSwitch({ onDark = true }: { onDark?: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const lang = usePrefs((s) => s.lang);
  const set = usePrefs((s) => s.set);
  const fg = onDark ? t.onHeader : t.text;
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, borderColor: onDark ? 'rgba(255,255,255,0.28)' : t.border, overflow: 'hidden' }}>
      {(['kz', 'ru'] as const).map((l) => {
        const on = lang === l;
        return (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={l === 'kz' ? 'Қазақша' : 'Русский'} // i18n-ok: название языка пишется на нём самом
            onPress={() => set({ lang: l })}
            style={{ paddingHorizontal: 12, minHeight: 32, justifyContent: 'center', backgroundColor: on ? (onDark ? '#FFFFFF' : t.primary) : 'transparent' }}
          >
            <Txt v="tiny" w="bold" color={on ? (onDark ? '#0B2F63' : t.onPrimary) : fg}>{l === 'kz' ? tr('langKz') : tr('langRu')}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

function A11yMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const p = usePrefs();
  const motion = useMotion();
  const setS = useSession((s) => s.set);
  const rows: { icon: IconName; label: string; hint?: string; value: boolean; on: (v: boolean) => void }[] = [
    { icon: 'moon-outline', label: tr('themeDark'), value: p.theme === 'dark', on: (v) => p.set({ theme: v ? 'dark' : 'light' }) },
    { icon: 'walk-outline', label: tr('lessMotion'), value: !motion, on: (v) => p.set({ lessMotion: v }) },
    { icon: 'tv-outline', label: tr('presentation'), hint: tr('presentationHint'), value: p.presentation, on: (v) => p.set({ presentation: v }) },
    { icon: 'notifications-outline', label: tr('sound'), value: p.sound, on: (v) => p.set({ sound: v }) },
  ];
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} onPress={onClose} accessibilityLabel={tr('close')} />
      <View style={{ position: 'absolute', top: 64, right: 12, left: 12, alignItems: 'flex-end' }} pointerEvents="box-none">
        <View style={{ width: '100%', maxWidth: 360, backgroundColor: t.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border, padding: 8, boxShadow: `0 12px 40px ${t.shadow}` } as ViewStyle}>
          <View style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="accessibility-outline" size={20} color={t.accent} />
            <Txt v="h3" style={{ flex: 1 }}>{tr('a11y')}</Txt>
            <IconButton icon="close" label={tr('close')} onPress={onClose} />
          </View>
          {rows.map((r) => (
            <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 52 }}>
              <Ionicons name={r.icon} size={20} color={t.textMuted} />
              <View style={{ flex: 1 }}>
                <Txt w="medium">{r.label}</Txt>
                {r.hint ? <Txt v="tiny" faint>{r.hint}</Txt> : null}
              </View>
              <Switch value={r.value} onValueChange={r.on} accessibilityLabel={r.label} trackColor={{ true: t.primary, false: t.borderStrong }} thumbColor="#FFFFFF" {...({ activeThumbColor: '#FFFFFF' } as object)} />
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: 6 }} />
          <Pressable accessibilityRole="button" onPress={() => { onClose(); setS({ tourOpen: true }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48 }}>
            <Ionicons name="help-buoy-outline" size={20} color={t.accent} />
            <Txt w="medium" color={t.accent}>{tr('howItWorks')}</Txt>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => { onClose(); router.push('/schemes'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48 }}>
            <Ionicons name="library-outline" size={20} color={t.accent} />
            <Txt w="medium" color={t.accent}>{tr('nav.schemes')}</Txt>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => { onClose(); router.push('/about'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48 }}>
            <Ionicons name="information-circle-outline" size={20} color={t.accent} />
            <Txt w="medium" color={t.accent}>{tr('nav.about')}</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Header({ operator }: { operator: string }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const { demo } = useLabels();
  const presentation = usePrefs((s) => s.presentation);
  const theme = usePrefs((s) => s.theme);
  const set = usePrefs((s) => s.set);
  const setS = useSession((s) => s.set);
  const qc = useQueryClient();
  const [menu, setMenu] = useState(false);
  const insets = useSafeAreaInsets();
  const phone = bp === 'phone';

  const logout = async () => {
    await api.logout().catch(() => {});
    set({ token: '' });
    qc.clear();
    router.replace('/signin');
  };

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.headerStrip }} dataSet={{ noprint: 1 }}>
      {/* Верхняя полоса: всегда видно, что это концепт, а не сервис МВД */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Ionicons name="school-outline" size={14} color={t.onHeaderMuted} />
        <Txt v="tiny" color={t.onHeaderMuted} style={{ flex: 1, minWidth: 180 }}>{tr('stand')}</Txt>
        {demo && (
          <View accessibilityLabel={tr('demoHint')} style={{ backgroundColor: '#F2A600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            <Ionicons name="flask" size={12} color="#1F1500" />
            <Txt v="tiny" w="bold" color="#1F1500">{tr('demo')}</Txt>
          </View>
        )}
        <LangSwitch />
      </View>
      {/* Основная шапка */}
      <View style={{ backgroundColor: t.header, paddingHorizontal: phone ? 10 : 16, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: phone ? 4 : 12 }}>
        <Pressable accessibilityRole="link" accessibilityLabel="Тұзақ" onPress={() => router.push('/')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }}>
          <View style={{ flexShrink: 0 }}>
            <LogoMark size={phone ? 34 : 38} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Txt v="h3" w="bold" color={t.onHeader} numberOfLines={1}>Тұзақ</Txt>
            {!phone && <Txt v="tiny" color={t.onHeaderMuted} numberOfLines={1}>{tr('appTitle')}</Txt>}
          </View>
        </Pressable>
        <View style={{ flex: 1 }} />
        {!phone && !presentation && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${tr('commandPalette')} (Ctrl+K)`}
            onPress={() => setS({ paletteOpen: true })}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 38, paddingHorizontal: 12, borderRadius: radius.md,
              backgroundColor: hovered ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', minWidth: bp === 'desktop' ? 260 : undefined,
            })}
          >
            <Ionicons name="search" size={16} color={t.onHeaderMuted} />
            <Txt v="small" color={t.onHeaderMuted} style={{ flex: 1 }}>{tr('palette.placeholder')}</Txt>
            <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' }}>
              <Txt v="tiny" color={t.onHeaderMuted}>Ctrl K</Txt>
            </View>
          </Pressable>
        )}
        {phone && <IconButton icon="search" label={tr('commandPalette')} color={t.onHeader} onPress={() => setS({ paletteOpen: true })} />}
        {!phone && <IconButton icon={theme === 'dark' ? 'sunny-outline' : 'moon-outline'} label={theme === 'dark' ? tr('themeLight') : tr('themeDark')} color={t.onHeader} onPress={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} />}
        <IconButton icon="accessibility-outline" label={tr('a11y')} color={t.onHeader} onPress={() => setMenu(true)} />
        {!phone && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.18)' }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="small" w="bold" color={t.onHeader}>{operator.slice(0, 1).toUpperCase()}</Txt>
            </View>
            {bp === 'desktop' && (
              <View>
                <Txt v="tiny" color={t.onHeaderMuted}>{tr('onShift')}</Txt>
                <Txt v="small" w="semibold" color={t.onHeader} numberOfLines={1} style={{ maxWidth: 140 }}>{operator}</Txt>
              </View>
            )}
          </View>
        )}
        <IconButton icon="log-out-outline" label={tr('logout')} color={t.onHeader} onPress={logout} />
      </View>
      <A11yMenu open={menu} onClose={() => setMenu(false)} />
    </View>
  );
}

function Sidebar({ compact }: { compact: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const path = usePathname();
  const { data } = useAppState();
  const fresh = data?.stats.by_status.new ?? 0;
  return (
    <View accessibilityRole="navigation" dataSet={{ noprint: 1 }} style={{ width: compact ? 92 : 232, backgroundColor: t.surface, borderRightWidth: 1, borderRightColor: t.border, paddingVertical: 12, paddingHorizontal: compact ? 6 : 12, gap: 4 }}>
      {NAV.map((n) => {
        const on = isActive(path, n.href);
        return (
          <Pressable
            key={n.key}
            accessibilityRole="link"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tr(`nav.${n.key}`)}
            onPress={() => router.push(n.href as never)}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
              flexDirection: compact ? 'column' : 'row', alignItems: 'center', gap: compact ? 4 : 12, minHeight: compact ? 60 : 46,
              paddingHorizontal: compact ? 2 : 12, paddingVertical: compact ? 8 : 0, borderRadius: radius.md, justifyContent: compact ? 'center' : 'flex-start',
              backgroundColor: on ? t.accentSoft : hovered ? t.surfaceAlt : 'transparent',
            })}
          >
            {on && !compact && <View style={{ position: 'absolute', left: -12, top: 10, bottom: 10, width: 4, borderRadius: 2, backgroundColor: t.accent }} />}
            <Ionicons name={on ? n.iconOn : n.icon} size={compact ? 22 : 20} color={on ? t.accent : t.textMuted} />
            <Txt v={compact ? 'tiny' : 'small'} w={on ? 'semibold' : 'medium'} color={on ? t.accent : t.text} numberOfLines={2} center={compact} style={compact ? { fontSize: 11, lineHeight: 13 } : { flex: 1 }}>
              {compact ? tr(`navShort.${n.key}`) : tr(`nav.${n.key}`)}
            </Txt>
            {n.key === 'cases' && fresh > 0 && (
              <View style={compact ? { position: 'absolute', top: 4, right: 10 } : undefined}>
                <Badge label={String(fresh)} fg="#FFFFFF" bg={t.mode === 'light' ? '#B3261E' : '#C62828'} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function BottomNav() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { data } = useAppState();
  const fresh = data?.stats.by_status.new ?? 0;
  return (
    <View accessibilityRole="tablist" dataSet={{ noprint: 1 }} style={{ flexDirection: 'row', backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border, paddingBottom: Math.max(insets.bottom, 4), paddingTop: 4 }}>
      {/* на телефоне — 5 главных разделов; «Справочник» и «О проекте» — в меню спец. возможностей и палитре */}
      {NAV.filter((n) => n.key !== 'about' && n.key !== 'schemes').map((n) => {
        const on = isActive(path, n.href);
        return (
          <Pressable
            key={n.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tr(`nav.${n.key}`)}
            onPress={() => router.push(n.href as never)}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 2 }}
          >
            <View>
              <Ionicons name={on ? n.iconOn : n.icon} size={22} color={on ? t.accent : t.textMuted} />
              {n.key === 'cases' && fresh > 0 && (
                <View style={{ position: 'absolute', top: -4, right: -12, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#B3261E', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                  <Txt v="tiny" w="bold" color="#FFFFFF">{fresh}</Txt>
                </View>
              )}
            </View>
            <Txt v="tiny" w={on ? 'semibold' : 'medium'} color={on ? t.accent : t.textMuted} numberOfLines={2} center style={{ fontSize: 11, lineHeight: 13 }}>{tr(`navShort.${n.key}`)}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Следит за новыми заявками: тост + звук + «пульс» в очереди. */
function NewTicketWatcher() {
  const { data } = useAppState();
  const { scheme } = useLabels();
  const { t: tr } = useTranslation();
  const sound = usePrefs((s) => s.sound);
  const maxId = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    const top = data.tickets.reduce((m, x) => Math.max(m, x.id), 0);
    if (maxId.current == null) {
      maxId.current = top;
      return;
    }
    if (top > maxId.current) {
      const fresh = data.tickets.filter((x) => x.id > (maxId.current as number));
      maxId.current = top;
      const s = useSession.getState();
      s.set({ freshIds: [...s.freshIds, ...fresh.map((f) => f.id)] });
      fresh.forEach((f) =>
        toast(tr('newTicketToast', { id: f.id, scheme: scheme(f.scheme) }), 'ticket', { label: tr('open'), onPress: () => router.push(`/cases/${f.id}`) }),
      );
      if (sound) chime();
    }
  }, [data, scheme, sound, tr]);
  return null;
}

/** Горячие клавиши (веб): Ctrl+K, /, J/K, L, R, S. */
function Hotkeys() {
  const path = usePathname();
  const m = path.match(/^\/cases\/(\d+)/);
  const current = m ? Number(m[1]) : null;
  const { run } = useCaseActions(current);
  const { data } = useAppState();
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const s = useSession.getState();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        s.set({ paletteOpen: !s.paletteOpen });
        return;
      }
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey || s.paletteOpen || s.tourOpen || s.wizardFor != null) return;
      const key = e.key.toLowerCase();
      if (key === '/') {
        e.preventDefault();
        if (!path.startsWith('/cases')) router.push('/cases');
        s.set({ searchFocusTick: s.searchFocusTick + 1 });
      } else if (key === 'j' || key === 'k') {
        const ids = s.queueIds.length ? s.queueIds : (data?.tickets ?? []).map((x) => x.id);
        if (!ids.length) return;
        const i = current == null ? -1 : ids.indexOf(current);
        const next = key === 'j' ? ids[Math.min(ids.length - 1, i + 1)] : ids[Math.max(0, i - 1)];
        if (next != null) router.push(`/cases/${next}`);
      } else if (key === 'l' && current != null) {
        const tk = data?.tickets.find((x) => x.id === current);
        if (tk?.status === 'new') s.set({ wizardFor: current });
      } else if (key === 'r' && current != null) {
        // отчёт — только пока диалог агента активен
        if (data?.active.some((a) => a.ticket_id === current)) run('report');
      } else if (key === 's' && current != null) {
        const tk = data?.tickets.find((x) => x.id === current);
        if (tk?.status === 'in_work') run('stop');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [path, current, run, data]);
  return null;
}

export function Shell({ operator, children }: { operator: string; children: React.ReactNode }) {
  const t = useTheme();
  const bp = useBreakpoint();
  const { width } = useWindowDimensions();
  const path = usePathname();
  const presentation = usePrefs((s) => s.presentation);
  const compact = bp === 'tablet' || presentation || (path.startsWith('/cases') && width < 1600);
  const tourSeen = usePrefs((s) => s.tourSeen);
  const setS = useSession((s) => s.set);
  useEffect(() => {
    if (!tourSeen) setS({ tourOpen: true });
  }, [tourSeen, setS]);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Header operator={operator} />
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {bp !== 'phone' && <Sidebar compact={compact} />}
        <View style={{ flex: 1 }} accessibilityRole="main" nativeID="main">
          {children}
        </View>
      </View>
      {bp !== 'phone' && (
        <View dataSet={{ noprint: 1 }} style={{ paddingHorizontal: 16, paddingVertical: 5, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.surface }}>
          <TrustLine />
        </View>
      )}
      {bp === 'phone' && <BottomNav />}
      <NewTicketWatcher />
      <Hotkeys />
      <Toasts />
      <ConfirmHost />
      <CommandPalette />
      <Tour />
    </View>
  );
}

/** Строка доверия (раздел 11 п. 15 ТЗ): коротко, кто принимает решения и где след. */
export function TrustLine({ center }: { center?: boolean }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: center ? 'center' : 'flex-start' }}>
      <Ionicons name="shield-checkmark-outline" size={13} color={t.textMuted} />
      <Txt v="tiny" muted style={{ flexShrink: 1 }}>{tr('trust')}</Txt>
    </View>
  );
}

/** Прокручиваемая страница с отступами и ограничением ширины. */
export function Page({ children, max = 1280, pad }: { children: React.ReactNode; max?: number; pad?: number }) {
  const bp = useBreakpoint();
  const p = pad ?? (bp === 'phone' ? 12 : 24);
  return (
    <ScrollView dataSet={{ printScroll: 1 }} style={{ flex: 1 }} contentContainerStyle={{ padding: p, paddingBottom: p + 24, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: max, gap: bp === 'phone' ? 12 : 18 }}>
        {children}
        {/* на телефоне подвала оболочки нет — строка доверия в конце страницы */}
        {bp === 'phone' && <View style={{ paddingTop: 8 }}><TrustLine center /></View>}
      </View>
    </ScrollView>
  );
}
