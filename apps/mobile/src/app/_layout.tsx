import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { Unbounded_700Bold } from '@expo-google-fonts/unbounded/700Bold';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createQueryClient } from '@/api/queries';
import { LanguagePicker } from '@/features/LanguagePicker';
import { NameForm } from '@/features/NameForm';
import { I18nProvider, useI18n } from '@/i18n';
import { FiltersProvider } from '@/lib/filters';
import { SessionProvider, useSession } from '@/lib/session';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);

  // Free time may have changed while the app was in the background.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <ThemeProvider>
            <SessionProvider>
              <FiltersProvider>
                <Navigation />
              </FiltersProvider>
            </SessionProvider>
          </ThemeProvider>
        </I18nProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const { colors, ready: themeReady } = useTheme();
  const { language, chosen, confirmChoice, ready: languageReady } = useI18n();
  const { ready, introduced } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Unbounded_700Bold,
  });
  const canShow = ready && themeReady && languageReady && (fontsLoaded || fontError !== null);
  useEffect(() => {
    if (canShow) void SplashScreen.hideAsync();
  }, [canShow]);
  if (!canShow) return null;
  return (
    <View style={[styles.page, { backgroundColor: colors.soft }]}>
      <View style={[styles.phone, { direction: language.rtl ? 'rtl' : 'ltr' }]}>
        <ToastProvider>
          {!chosen ? (
            <LanguagePicker first onDone={confirmChoice} />
          ) : introduced ? (
            <Screens />
          ) : (
            <NameForm first />
          )}
        </ToastProvider>
      </View>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
    </View>
  );
}

function Screens() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="login" options={{ presentation: 'modal' }} />
      <Stack.Screen name="name" options={{ presentation: 'modal' }} />
      <Stack.Screen name="review/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="booked/[id]" options={{ gestureEnabled: false }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' },
  // On a wide browser window the app stays a readable phone-sized column.
  phone: { flex: 1, width: '100%', maxWidth: 560 },
});
