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
import { SessionProvider, useSession } from '@/lib/session';
import { useColors } from '@/ui/theme';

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
        <SessionProvider>
          <Navigation />
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const colors = useColors();
  const { ready } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Unbounded_700Bold,
  });
  const canShow = ready && (fontsLoaded || fontError !== null);
  useEffect(() => {
    if (canShow) void SplashScreen.hideAsync();
  }, [canShow]);
  if (!canShow) return null;
  return (
    <View style={[styles.page, { backgroundColor: colors.soft }]}>
      <View style={styles.phone}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="login" options={{ presentation: 'modal' }} />
          <Stack.Screen name="review/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="booked/[id]" options={{ gestureEnabled: false }} />
        </Stack>
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' },
  // On a wide browser window the app stays a readable phone-sized column.
  phone: { flex: 1, width: '100%', maxWidth: 560 },
});
