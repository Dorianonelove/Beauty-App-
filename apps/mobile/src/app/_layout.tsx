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
import { CityPicker } from '@/features/CityPicker';
import { NameForm } from '@/features/NameForm';
import { I18nProvider, useI18n } from '@/i18n';
import { CityProvider, useCity } from '@/lib/city';
import { FiltersProvider } from '@/lib/filters';
import { usePush } from '@/lib/push';
import { SessionProvider, useSession } from '@/lib/session';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

// A screen that fails to draw shows what happened and a way to retry, not an empty page.
export { ErrorBoundary } from 'expo-router';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
	const [queryClient] = useState(createQueryClient);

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
							<CityProvider>
								<FiltersProvider>
									<Navigation />
								</FiltersProvider>
							</CityProvider>
						</SessionProvider>
					</ThemeProvider>
				</I18nProvider>
			</QueryClientProvider>
		</SafeAreaProvider>
	);
}

function Navigation() {
	const { colors, ready: themeReady } = useTheme();
	const { language, ready: languageReady } = useI18n();
	const { city, ready: cityReady } = useCity();
	const { ready, introduced } = useSession();
	const [fontsLoaded, fontError] = useFonts({
		Manrope_500Medium,
		Manrope_700Bold,
		Manrope_800ExtraBold,
		Unbounded_700Bold,
	});
	const canShow = ready && themeReady && languageReady && cityReady && (fontsLoaded || fontError !== null);
	useEffect(() => {
		if (canShow) void SplashScreen.hideAsync();
	}, [canShow]);
	if (!canShow) return null;
	return (
		<View style={[styles.page, { backgroundColor: colors.soft }]}>
			<View style={[styles.phone, { direction: language.rtl ? 'rtl' : 'ltr' }]}>
				<ToastProvider>
					{!city ? <CityPicker first /> : introduced ? <Screens /> : <NameForm first />}
				</ToastProvider>
			</View>
			<StatusBar style={colors.dark ? 'light' : 'dark'} />
		</View>
	);
}

function Screens() {
	const { colors } = useTheme();
	usePush();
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
	phone: { flex: 1, width: '100%', maxWidth: 560 },
});
