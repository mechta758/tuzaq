import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { LangSwitch } from '@/components/Shell';
import { LogoMark } from '@/components/Logo';
import { Appear } from '@/components/motion';
import { Badge, Button, Card, Field, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { usePrefs } from '@/lib/store';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';

export default function Login() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const qc = useQueryClient();
  const set = usePrefs((s) => s.set);
  const [operator, setOperator] = useState(usePrefs.getState().operator);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, retry: false });

  if (me.data?.operator) return <Redirect href="/" />;

  const submit = async () => {
    if (!operator.trim()) return setError(tr('login.operator_required'));
    setBusy(true);
    setError('');
    try {
      const r = await api.auth(password, operator.trim());
      if (r.ok) {
        set({ operator: r.operator ?? operator.trim(), token: Platform.OS === 'web' ? '' : r.token ?? '' });
        qc.clear();
        router.replace('/');
      } else setError(tr(`login.${r.code ?? 'bad'}` as never, { defaultValue: tr('login.bad') }));
    } catch {
      setError(tr('login.network'));
    } finally {
      setBusy(false);
    }
  };

  const wide = bp !== 'phone';
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Полоса-предупреждение: концепт, не сервис МВД */}
      <View style={{ backgroundColor: t.headerStrip, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <Ionicons name="school-outline" size={16} color={t.onHeaderMuted} />
          <Txt v="small" color={t.onHeaderMuted} style={{ flexShrink: 1 }}>{tr('stand')}</Txt>
        </View>
        <LangSwitch />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, flexDirection: wide ? 'row' : 'column' }}>
        {/* Левая панель — бренд */}
        <View style={{ flex: wide ? 1.1 : undefined, backgroundColor: t.header, padding: wide ? 56 : 24, justifyContent: 'center', gap: 20 }}>
          <Appear>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <LogoMark size={wide ? 64 : 48} />
              <View>
                <Txt v="display" color={t.onHeader}>Тұзақ</Txt>
                <Txt color={t.onHeaderMuted}>{tr('appTitle')}</Txt>
              </View>
            </View>
          </Appear>
          {wide && (
            <Appear delay={120}>
              <View style={{ gap: 14, maxWidth: 520 }}>
                {(['p1', 'p2', 'p3'] as const).map((k, i) => (
                  <View key={k} style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                      <Txt v="small" w="bold" color={t.onHeader}>{i + 1}</Txt>
                    </View>
                    <Txt color={t.onHeaderMuted} style={{ flex: 1 }}>{tr(`about.${k}`)}</Txt>
                  </View>
                ))}
              </View>
            </Appear>
          )}
        </View>
        {/* Правая панель — форма */}
        <View style={{ flex: 1, padding: wide ? 48 : 16, justifyContent: 'center', alignItems: 'center' }}>
          <Appear delay={80} style={{ width: '100%', maxWidth: 420 }}>
            <Card pad={wide ? 28 : 20} style={{ gap: 18 }}>
              <View style={{ gap: 6 }}>
                <Txt v="h1" accessibilityRole="header">{tr('login.title')}</Txt>
                <Txt v="small" muted>{tr('login.subtitle')}</Txt>
              </View>
              <Field
                label={tr('login.operator')}
                icon="person-circle-outline"
                placeholder={tr('login.operatorPh')}
                value={operator}
                onChangeText={setOperator}
                autoComplete="name"
                returnKeyType="next"
                onSubmitEditing={() => pwRef.current?.focus()}
                maxLength={40}
              />
              <Field
                ref={pwRef}
                label={tr('login.password')}
                icon="lock-closed-outline"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                autoComplete="current-password"
                onSubmitEditing={submit}
                returnKeyType="go"
              />
              {error ? (
                <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: t.dangerSoft }}>
                  <Ionicons name="alert-circle" size={18} color={t.danger} />
                  <Txt v="small" color={t.danger} w="medium">{error}</Txt>
                </View>
              ) : null}
              <Button kind="primary" size="lg" full label={tr('login.submit')} icon="log-in-outline" onPress={submit} loading={busy} />
              <Badge label={tr('standShort')} fg={t.textMuted} bg={t.neutralSoft} icon="school-outline" />
            </Card>
            <Txt v="tiny" faint center style={{ marginTop: 16 }}>{tr('login.footer')}</Txt>
          </Appear>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
