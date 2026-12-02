import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, Slot, router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Shell } from '@/components/Shell';
import { Spinner } from '@/components/ui';
import { AuthError, api, setAuthLostHandler } from '@/lib/api';
import { usePrefs } from '@/lib/store';
import { useTheme } from '@/lib/theme';

export default function AppLayout() {
  const t = useTheme();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, retry: false, staleTime: 60_000 });

  useEffect(() => {
    setAuthLostHandler(() => {
      qc.clear();
      router.replace('/signin');
    });
  }, [qc]);

  useEffect(() => {
    if (me.data?.operator) usePrefs.getState().set({ operator: me.data.operator });
  }, [me.data]);

  if (me.error instanceof AuthError || (me.error && !me.data) || (me.data && !me.data.operator)) return <Redirect href="/signin" />;
  if (!me.data)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <Spinner size={28} />
      </View>
    );
  return (
    <Shell operator={me.data.operator ?? ''}>
      <Slot />
    </Shell>
  );
}
