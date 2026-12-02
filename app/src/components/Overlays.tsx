// Тосты, подтверждение, палитра команд (Ctrl+K) и пошаговая подсказка «Как работает Тұзақ».
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeInRight, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeedback } from '@/lib/feedback';
import { useAppState, useLabels } from '@/lib/hooks';
import { usePrefs, useSession } from '@/lib/store';
import { font, radius, useBreakpoint, useMotion, useTheme } from '@/lib/theme';
import { Button, IconButton, Txt, type IconName } from './ui';

export function Toasts() {
  const t = useTheme();
  const { toasts, dismiss } = useFeedback();
  const bp = useBreakpoint();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const icon: Record<string, { name: IconName; color: string }> = {
    info: { name: 'information-circle', color: t.accent },
    success: { name: 'checkmark-circle', color: t.success },
    error: { name: 'alert-circle', color: t.danger },
    ticket: { name: 'mail-unread', color: t.accent },
  };
  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={{ position: 'absolute', right: 16, left: bp === 'phone' ? 16 : undefined, bottom: bp === 'phone' ? 76 + insets.bottom : 20, gap: 8, alignItems: 'flex-end' }}
    >
      {toasts.map((x) => (
        <Animated.View
          key={x.id}
          entering={motion ? FadeInRight.duration(260) : undefined}
          exiting={motion ? FadeOut.duration(200) : undefined}
          style={{
            width: bp === 'phone' ? '100%' : 380, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingLeft: 14,
            backgroundColor: t.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border,
            borderLeftWidth: 4, borderLeftColor: icon[x.kind].color, boxShadow: `0 10px 30px ${t.shadow}`,
          } as ViewStyle}
        >
          <Ionicons name={icon[x.kind].name} size={22} color={icon[x.kind].color} />
          <Txt v="small" w="medium" style={{ flex: 1 }}>{x.text}</Txt>
          {x.action && <Button size="sm" kind="primary" label={x.action.label} onPress={() => { x.action?.onPress(); dismiss(x.id); }} />}
          <IconButton icon="close" label="×" size={18} onPress={() => dismiss(x.id)} />
        </Animated.View>
      ))}
    </View>
  );
}

export function ConfirmHost() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const c = useFeedback((s) => s.confirm);
  return (
    <Modal visible={!!c} transparent animationType="fade" onRequestClose={() => c?.resolve(false)}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 }]}>
        {c && (
          <View accessibilityRole="alert" style={{ width: '100%', maxWidth: 440, backgroundColor: t.surface, borderRadius: radius.xl, padding: 22, gap: 16, borderWidth: 1, borderColor: t.border }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.danger ? t.dangerSoft : t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={c.danger ? 'warning' : 'help'} size={22} color={c.danger ? t.danger : t.accent} />
              </View>
              <Txt style={{ flex: 1 }} w="medium">{c.text}</Txt>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <Button label={tr('cancel')} onPress={() => c.resolve(false)} />
              <Button label={c.ok ?? tr('confirm')} kind={c.danger ? 'dangerSolid' : 'primary'} onPress={() => c.resolve(true)} />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

interface Cmd {
  id: string;
  group: 'go' | 'actions' | 'cases';
  label: string;
  hint?: string;
  icon: IconName;
  run: () => void;
}

export function CommandPalette() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const open = useSession((s) => s.paletteOpen);
  const setS = useSession((s) => s.set);
  const prefs = usePrefs();
  const { data } = useAppState();
  const { scheme } = useLabels();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setSel(0);
      setTimeout(() => input.current?.focus(), 50);
    }
  }, [open]);

  const close = () => setS({ paletteOpen: false });
  const cmds: Cmd[] = useMemo(() => {
    const go = (href: string) => () => router.push(href as never);
    const list: Cmd[] = [
      { id: 'home', group: 'go', label: tr('nav.home'), icon: 'speedometer-outline', run: go('/') },
      { id: 'cases', group: 'go', label: tr('nav.cases'), icon: 'file-tray-full-outline', run: go('/cases') },
      { id: 'analytics', group: 'go', label: tr('nav.analytics'), icon: 'bar-chart-outline', run: go('/analytics') },
      { id: 'graph', group: 'go', label: tr('nav.graph'), icon: 'git-network-outline', run: go('/graph') },
      { id: 'schemes', group: 'go', label: tr('nav.schemes'), icon: 'library-outline', run: go('/schemes') },
      { id: 'journal', group: 'go', label: tr('nav.journal'), icon: 'reader-outline', run: go('/journal') },
      { id: 'about', group: 'go', label: tr('nav.about'), icon: 'information-circle-outline', run: go('/about') },
      { id: 'theme', group: 'actions', label: tr('palette.toggleTheme'), icon: 'moon-outline', run: () => prefs.set({ theme: prefs.theme === 'dark' ? 'light' : 'dark' }) },
      { id: 'lang', group: 'actions', label: tr('palette.toggleLang'), icon: 'language-outline', run: () => prefs.set({ lang: prefs.lang === 'ru' ? 'kz' : 'ru' }) },
      { id: 'pres', group: 'actions', label: tr('palette.togglePresentation'), icon: 'tv-outline', run: () => prefs.set({ presentation: !prefs.presentation }) },
      { id: 'motion', group: 'actions', label: tr('lessMotion'), icon: 'walk-outline', run: () => prefs.set({ lessMotion: !(prefs.lessMotion ?? false) }) },
      { id: 'tour', group: 'actions', label: tr('palette.tour'), icon: 'help-buoy-outline', run: () => setS({ tourOpen: true }) },
    ];
    for (const tk of data?.tickets ?? []) {
      list.push({
        id: `t${tk.id}`, group: 'cases', label: `${tr('ticketN', { id: tk.id })} · ${scheme(tk.scheme)}`,
        hint: `${tr(`status.${tk.status}`)} · ${tk.contacts.join(' ')}`, icon: 'document-text-outline', run: go(`/cases/${tk.id}`),
      });
    }
    return list;
  }, [tr, prefs, data, scheme, setS]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^[#№]/, '');
    if (!s) return cmds.filter((c) => c.group !== 'cases').concat(cmds.filter((c) => c.group === 'cases').slice(0, 5));
    return cmds.filter((c) => (c.label + ' ' + (c.hint ?? '')).toLowerCase().includes(s) || (c.group === 'cases' && c.id === `t${s}`)).slice(0, 30);
  }, [cmds, q]);

  const exec = (c?: Cmd) => {
    if (!c) return;
    close();
    c.run();
  };

  const onKey = (e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
    const k = e.nativeEvent.key;
    if (k === 'ArrowDown') { e.preventDefault?.(); setSel((i) => Math.min(filtered.length - 1, i + 1)); }
    else if (k === 'ArrowUp') { e.preventDefault?.(); setSel((i) => Math.max(0, i - 1)); }
    else if (k === 'Escape') close();
  };

  let lastGroup = '';
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} onPress={close} accessibilityLabel={tr('close')} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: '10%', left: 12, right: 12, alignItems: 'center' }}>
        <View accessibilityRole="search" style={{ width: '100%', maxWidth: 620, backgroundColor: t.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: t.border, overflow: 'hidden', boxShadow: `0 24px 60px ${t.shadow}` } as ViewStyle}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Ionicons name="search" size={20} color={t.textMuted} />
            <TextInput
              ref={input}
              value={q}
              onChangeText={(v) => { setQ(v); setSel(0); }}
              placeholder={tr('palette.placeholder')}
              placeholderTextColor={t.textFaint}
              onKeyPress={onKey as never}
              onSubmitEditing={() => exec(filtered[sel])}
              accessibilityLabel={tr('palette.placeholder')}
              style={{ flex: 1, minHeight: 56, fontFamily: font.regular, fontSize: 16, color: t.text, outlineStyle: 'none' } as never}
            />
            <Txt v="tiny" faint>Esc</Txt>
          </View>
          <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
            {filtered.length === 0 && <View style={{ padding: 20 }}><Txt muted center>{tr('palette.empty')}</Txt></View>}
            {filtered.map((c, i) => {
              const header = c.group !== lastGroup ? (lastGroup = c.group) : null;
              const on = i === sel;
              return (
                <React.Fragment key={c.id}>
                  {header && <Txt v="tiny" w="semibold" faint style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, textTransform: 'uppercase', letterSpacing: 0.6 }}>{tr(`palette.${header}`)}</Txt>}
                  <Pressable
                    accessibilityRole="menuitem"
                    onPress={() => exec(c)}
                    onHoverIn={() => setSel(i)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 16, backgroundColor: on ? t.accentSoft : 'transparent' }}
                  >
                    <Ionicons name={c.icon} size={18} color={on ? t.accent : t.textMuted} />
                    <View style={{ flex: 1 }}>
                      <Txt v="small" w="medium" numberOfLines={2}>{c.label}</Txt>
                      {c.hint ? <Txt v="tiny" faint numberOfLines={2}>{c.hint}</Txt> : null}
                    </View>
                    {on && <Ionicons name="return-down-back" size={16} color={t.accent} />}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </ScrollView>
          {Platform.OS === 'web' && (
            <View style={{ padding: 10, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.surfaceAlt }}>
              <Txt v="tiny" faint>{tr('palette.hotkeys')}</Txt>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const TOUR_ICONS: IconName[] = ['chatbubble-ellipses-outline', 'file-tray-full-outline', 'shield-checkmark-outline', 'sparkles-outline', 'git-network-outline'];

export function Tour() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const open = useSession((s) => s.tourOpen);
  const setS = useSession((s) => s.set);
  const setP = usePrefs((s) => s.set);
  const motion = useMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (open) setI(0);
  }, [open]);
  const close = () => {
    setS({ tourOpen: false });
    setP({ tourSeen: true });
  };
  const last = i === 4;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 }]}>
        <View accessibilityRole="dialog" aria-modal style={{ width: '100%', maxWidth: 520, backgroundColor: t.surface, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: t.border }}>
          <View style={{ backgroundColor: t.header, padding: 20, gap: 6 }}>
            <Txt v="tiny" w="semibold" color={t.onHeaderMuted} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>{tr('howItWorks')} · {i + 1}/5</Txt>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[0, 1, 2, 3, 4].map((k) => (
                <View key={k} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: k <= i ? '#7DB6FF' : 'rgba(255,255,255,0.2)' }} />
              ))}
            </View>
          </View>
          <Animated.View key={i} entering={motion ? FadeInDown.duration(300) : undefined} style={{ padding: 24, gap: 14, minHeight: 210 }}>
            <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={TOUR_ICONS[i]} size={28} color={t.accent} />
            </View>
            <Txt v="h2">{tr(`tour.s${i + 1}t`)}</Txt>
            <Txt muted>{tr(`tour.s${i + 1}`)}</Txt>
          </Animated.View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, paddingTop: 0, flexWrap: 'wrap' }}>
            <Button kind="ghost" label={tr('tour.skip')} onPress={close} />
            <View style={{ flex: 1 }} />
            {i > 0 && <Button label={tr('tour.back')} onPress={() => setI(i - 1)} />}
            <Button kind="primary" label={last ? tr('tour.finish') : tr('tour.next')} icon={last ? 'checkmark' : 'arrow-forward'} onPress={() => (last ? close() : setI(i + 1))} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
