// Базовые элементы интерфейса: текст, карточки, кнопки, чипы, бейджи, поля, меню.
import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewProps, type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { font, radius, statusColor, useMotion, useScale, useTheme, verdictColor } from '@/lib/theme';
import type { Status } from '@/lib/types';

export type IconName = keyof typeof Ionicons.glyphMap;

// ---------- текст ----------
const SIZES = { display: 30, h1: 24, h2: 19, h3: 16, body: 14.5, small: 13, tiny: 11.5 } as const;
type Variant = keyof typeof SIZES;

export function Txt({
  v = 'body', w, color, muted, faint, style, center, mono, ...rest
}: TextProps & { v?: Variant; w?: keyof typeof font; color?: string; muted?: boolean; faint?: boolean; center?: boolean; mono?: boolean }) {
  const t = useTheme();
  const scale = useScale();
  const size = SIZES[v] * scale;
  const weight = w ?? (v === 'display' || v === 'h1' ? 'bold' : v === 'h2' || v === 'h3' ? 'semibold' : 'regular');
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: font[weight],
          fontSize: size,
          lineHeight: Math.round(size * (v === 'display' || v === 'h1' ? 1.2 : 1.45)),
          color: color ?? (faint ? t.textFaint : muted ? t.textMuted : t.text),
          textAlign: center ? 'center' : undefined,
        },
        mono && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}

// ---------- карточка ----------
export function Card({ style, children, pad = 16, ...rest }: ViewProps & { pad?: number }) {
  const t = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: t.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: t.border,
          padding: pad,
          boxShadow: `0 1px 2px ${t.shadow}, 0 4px 16px ${t.shadow}`,
        } as ViewStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ title, icon, right, sub }: { title: string; icon?: IconName; right?: React.ReactNode; sub?: string }) {
  const t = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {icon && <Ionicons name={icon} size={18} color={t.accent} />}
        <View style={{ flexShrink: 1 }}>
          <Txt v="h3" accessibilityRole="header">{title}</Txt>
          {sub ? <Txt v="tiny" faint>{sub}</Txt> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

// ---------- кнопки ----------
type BtnKind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid';

export const Button = forwardRef<React.ComponentRef<typeof Pressable>, PressableProps & {
  label: string; icon?: IconName; kind?: BtnKind; size?: 'md' | 'lg' | 'sm'; loading?: boolean; full?: boolean; style?: StyleProp<ViewStyle>;
}>(function Button({ label, icon, kind = 'secondary', size = 'md', loading, full, disabled, style, ...rest }, ref) {
  const t = useTheme();
  const scale = useScale();
  const palette: Record<BtnKind, { bg: string; fg: string; border: string; hover: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary, border: t.primary, hover: t.primaryHover },
    secondary: { bg: t.surface, fg: t.text, border: t.borderStrong, hover: t.surfaceSunk },
    ghost: { bg: 'transparent', fg: t.accent, border: 'transparent', hover: t.accentSoft },
    danger: { bg: t.surface, fg: t.danger, border: t.danger, hover: t.dangerSoft },
    dangerSolid: { bg: '#B3261E', fg: '#FFFFFF', border: '#B3261E', hover: '#931F18' },
  };
  const p = palette[kind];
  const h = size === 'lg' ? 52 : size === 'sm' ? 36 : 44;
  const off = disabled || loading;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      {...rest}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        {
          minHeight: h * Math.min(scale, 1.1),
          paddingHorizontal: size === 'sm' ? 12 : 18,
          paddingVertical: 4,
          maxWidth: '100%', // не шире контейнера: длинная подпись переносится, а не вылезает за край
          flexShrink: 1,
          borderRadius: radius.md,
          backgroundColor: hovered || pressed ? p.hover : p.bg,
          borderWidth: 1,
          borderColor: p.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: off ? 0.55 : 1,
          alignSelf: full ? 'stretch' : 'flex-start',
          transform: [{ scale: pressed ? 0.98 : 1 }],
        } as ViewStyle,
        style,
      ]}
    >
      {loading ? <Spinner color={p.fg} /> : icon ? <Ionicons name={icon} size={size === 'lg' ? 20 : 17} color={p.fg} /> : null}
      {/* длинная подпись переносится на вторую строку, а не обрезается «…» */}
      <Txt v={size === 'lg' ? 'h3' : 'small'} w="semibold" color={p.fg} numberOfLines={2} style={{ flexShrink: 1, textAlign: 'center' }}>
        {label}
      </Txt>
    </Pressable>
  );
});

export function IconButton({
  icon, label, onPress, color, size = 20, active, style,
}: { icon: IconName; label: string; onPress?: () => void; color?: string; size?: number; active?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      {...(Platform.OS === 'web' ? { title: label } : {})}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        {
          width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
          backgroundColor: active ? t.accentSoft : hovered || pressed ? 'rgba(127,145,170,0.16)' : 'transparent',
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={size} color={color ?? t.textMuted} />
    </Pressable>
  );
}

export function Spinner({ color, size = 16 }: { color?: string; size?: number }) {
  const t = useTheme();
  const motion = useMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (motion) r.value = withRepeat(withTiming(360, { duration: 800 }), -1, false);
  }, [motion, r]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View style={st}>
      <Ionicons name="sync-outline" size={size} color={color ?? t.accent} />
    </Animated.View>
  );
}

// ---------- чипы и бейджи ----------
export function Chip({
  label, active, onPress, count, icon, style,
}: { label: string; active?: boolean; onPress?: () => void; count?: number; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={count != null ? `${label}: ${count}` : label}
      onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
        {
          minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6,
          borderWidth: 1,
          borderColor: active ? t.primary : t.border,
          backgroundColor: active ? t.primary : hovered ? t.surfaceSunk : t.surface,
        },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={active ? t.onPrimary : t.textMuted} />}
      <Txt v="small" w="medium" color={active ? t.onPrimary : t.text}>{label}</Txt>
      {count != null && (
        <View style={{ minWidth: 22, paddingHorizontal: 6, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? 'rgba(255,255,255,0.22)' : t.surfaceSunk }}>
          <Txt v="tiny" w="semibold" color={active ? t.onPrimary : t.textMuted} mono>{count}</Txt>
        </View>
      )}
    </Pressable>
  );
}

export function Badge({ label, fg, bg, icon }: { label: string; fg: string; bg: string; icon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: bg, alignSelf: 'flex-start' }}>
      {icon && <Ionicons name={icon} size={13} color={fg} />}
      <Txt v="tiny" w="semibold" color={fg}>{label}</Txt>
    </View>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const c = statusColor(t, status);
  return <Badge label={tr(`status.${status}`)} fg={c.fg} bg={c.bg} icon={c.icon} />;
}

export function VerdictBadge({ verdict }: { verdict: string }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const c = verdictColor(t, verdict);
  return <Badge label={tr(`verdict.${verdict}`, { defaultValue: verdict })} fg={c.fg} bg={c.bg} icon={c.icon} />;
}

export function SimTag() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return <Badge label={tr('sim')} fg={t.textMuted} bg={t.neutralSoft} icon="flask-outline" />;
}

// ---------- поля ----------
export const Field = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps & { label?: string; icon?: IconName; containerStyle?: StyleProp<ViewStyle> }>(
  function Field({ label, icon, containerStyle, style, ...rest }, ref) {
    const t = useTheme();
    const scale = useScale();
    const [focus, setFocus] = useState(false);
    return (
      <View style={[{ gap: 6 }, containerStyle]}>
        {label ? <Txt v="small" w="medium" muted>{label}</Txt> : null}
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12,
            borderRadius: radius.md, borderWidth: focus ? 2 : 1, borderColor: focus ? t.focus : t.borderStrong, backgroundColor: t.surface,
          }}
        >
          {icon && <Ionicons name={icon} size={18} color={t.textFaint} />}
          <TextInput
            ref={ref}
            placeholderTextColor={t.textFaint}
            onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }}
            onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
            {...rest}
            accessibilityLabel={rest.accessibilityLabel ?? label ?? rest.placeholder}
            style={[{ flex: 1, minHeight: 40, fontFamily: font.regular, fontSize: 14.5 * scale, color: t.text, outlineStyle: 'none' } as object as TextStyle, style]}
          />
        </View>
      </View>
    );
  },
);

export function Checkbox({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1,
        borderColor: checked ? t.success : t.border, backgroundColor: checked ? t.successSoft : hovered ? t.surfaceAlt : t.surface,
      })}
    >
      <View
        style={{
          width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: checked ? t.success : t.borderStrong,
          backgroundColor: checked ? t.success : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1,
        }}
      >
        {checked && <Ionicons name="checkmark" size={16} color={t.mode === 'light' ? '#fff' : '#0A1120'} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt w="semibold">{label}</Txt>
        {hint ? <Txt v="small" muted>{hint}</Txt> : null}
      </View>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange, small,
}: { options: { value: T; label: string; icon?: IconName }[]; value: T; onChange: (v: T) => void; small?: boolean }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: t.surfaceSunk, borderRadius: radius.md, padding: 3, gap: 2, alignSelf: 'flex-start' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: small ? 32 : 38, paddingHorizontal: small ? 10 : 14, borderRadius: radius.md - 2, flexDirection: 'row', alignItems: 'center', gap: 6,
              backgroundColor: on ? t.surface : 'transparent',
              boxShadow: on ? `0 1px 3px ${t.shadow}` : undefined,
            } as ViewStyle}
          >
            {o.icon && <Ionicons name={o.icon} size={15} color={on ? t.accent : t.textMuted} />}
            <Txt v="small" w={on ? 'semibold' : 'medium'} color={on ? t.text : t.textMuted}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Выбор из списка: кнопка + всплывающий список (работает и на вебе, и на телефоне). */
export function Select<T extends string | number>({
  value, options, onChange, label, icon, openSignal,
}: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void; label: string; icon?: IconName; openSignal?: number }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [open, setOpen] = useState(false);
  // openSignal: родитель может открыть список (например, после ошибки pick_actor)
  useEffect(() => {
    if (openSignal) setOpen(true);
  }, [openSignal]);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        onPress={() => setOpen(true)}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
          minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: t.border,
          backgroundColor: hovered ? t.surfaceSunk : t.surface, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', paddingVertical: 4,
        })}
      >
        {icon && <Ionicons name={icon} size={14} color={t.textMuted} />}
        {/* подпись целиком, с переносом — без обрезки «…» */}
        <Txt v="small" w="medium" style={{ flexShrink: 1 }}>{current?.label ?? label}</Txt>
        <Ionicons name="chevron-down" size={14} color={t.textMuted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 }]} onPress={() => setOpen(false)} accessibilityLabel={tr('close')}>
          <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: 420, maxHeight: '80%' }}>
            <Card pad={8} style={{ maxHeight: '100%' }}>
              <View style={{ padding: 10 }}><Txt v="h3">{label}</Txt></View>
              <ScrollView>
                {options.map((o) => {
                  const on = o.value === value;
                  return (
                    <Pressable
                      key={String(o.value)}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: on }}
                      onPress={() => { onChange(o.value); setOpen(false); }}
                      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                        minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: 10,
                        backgroundColor: on ? t.accentSoft : hovered ? t.surfaceAlt : 'transparent',
                      })}
                    >
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={on ? t.accent : t.textFaint} />
                      <Txt style={{ flex: 1 }}>{o.label}</Txt>
                      {o.count != null && <Txt v="small" muted mono>{o.count}</Txt>}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// ---------- skeleton ----------
export function Skeleton({ h = 16, w = '100%', r = 8, style }: { h?: number; w?: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const motion = useMotion();
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (motion) o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 700 })), -1);
  }, [motion, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View accessibilityLabel="…" style={[{ height: h, width: w, borderRadius: r, backgroundColor: t.surfaceSunk }, st, style]} />;
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <Card style={{ gap: 10 }}>
      <Skeleton h={18} w="40%" />
      {Array.from({ length: lines }).map((_, i) => <Skeleton key={i} h={12} w={i === lines - 1 ? '70%' : '100%'} />)}
    </Card>
  );
}

export function Empty({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={26} color={t.accent} />
      </View>
      <Txt w="semibold" center>{title}</Txt>
      {hint ? <Txt v="small" muted center style={{ maxWidth: 320 }}>{hint}</Txt> : null}
    </View>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border, alignSelf: 'stretch' }} />;
}

/** Пульсирующая точка — «новое» / «в эфире». */
export function PulseDot({ color, size = 10 }: { color: string; size?: number }) {
  const motion = useMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (motion) s.value = withRepeat(withSequence(withTiming(2.2, { duration: 900 }), withTiming(1, { duration: 0 })), -1);
  }, [motion, s]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: 1.6 - s.value * 0.7 }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ring]} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' },
});
