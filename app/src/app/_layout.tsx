import '@/lib/i18n';
import '../global.css';
import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts,
} from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import i18n from '@/lib/i18n';
import { usePrefs } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: (n, e) => !(e instanceof Error && e.message === 'auth') && n < 2, refetchOnWindowFocus: true },
  },
});

function useHydrated() {
  const [ok, setOk] = useState(usePrefs.persist.hasHydrated());
  useEffect(() => {
    const unsub = usePrefs.persist.onFinishHydration(() => setOk(true));
    setOk(usePrefs.persist.hasHydrated());
    return unsub;
  }, []);
  return ok;
}

function Sync() {
  const lang = usePrefs((s) => s.lang);
  const t = useTheme();
  useEffect(() => {
    i18n.changeLanguage(lang);
    if (Platform.OS === 'web') {
      document.documentElement.lang = lang === 'kz' ? 'kk' : 'ru';
      document.title = i18n.t('docTitle', { lng: lang });
    }
  }, [lang]);
  useEffect(() => {
    if (Platform.OS === 'web') {
      document.body.style.backgroundColor = t.bg;
      document.documentElement.style.colorScheme = t.mode;
    }
  }, [t]);
  return <StatusBar style={t.mode === 'dark' ? 'light' : 'light'} />;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, ...Ionicons.font,
  });
  const hydrated = useHydrated();
  const t = useTheme();
  if (!fontsLoaded || !hydrated) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <QueryClientProvider client={queryClient}>
        <Sync />
        <Slot />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
