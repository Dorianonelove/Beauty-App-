import type { NotificationResponse } from 'expo-notifications';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from '@/api/client';
import { useI18n } from '@/i18n';
import { useSession } from './session';

const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
const projectId = extra?.eas?.projectId;

// Expo Go cannot receive remote notifications, and a token is only issued to an EAS project.
const supported =
	Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && projectId !== undefined;

// Loaded on demand: the module complains as soon as it is imported inside Expo Go.
const load = () => import('expo-notifications');

/** Registers the device of a signed-in person and opens the right screen when a notice is tapped. */
export function usePush(): void {
	const router = useRouter();
	const userId = useSession().me?.id;
	const { language } = useI18n();

	useEffect(() => {
		if (!supported || !userId) return;
		async function register() {
			const Notifications = await load();
			if (Platform.OS === 'android') {
				await Notifications.setNotificationChannelAsync('default', {
					name: 'Belora',
					importance: Notifications.AndroidImportance.HIGH,
				});
			}
			const { granted } = await Notifications.requestPermissionsAsync();
			if (!granted) return;
			const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId! });
			await api.put('/me/push-token', { token, language: language.code, locale: language.locale });
		}
		// Without notifications the app works as before; the next start tries again.
		register().catch(() => undefined);
	}, [userId, language]);

	useEffect(() => {
		if (!supported) return;
		let remove: (() => void) | undefined;
		let active = true;
		void load().then((Notifications) => {
			if (!active) return;
			Notifications.setNotificationHandler({
				handleNotification: async () => ({
					shouldShowBanner: true,
					shouldShowList: true,
					shouldPlaySound: true,
					shouldSetBadge: false,
				}),
			});
			const open = (response: NotificationResponse) => {
				const url = (response.notification.request.content.data as { url?: unknown }).url;
				if (typeof url === 'string' && url.startsWith('/')) router.push(url);
			};
			// The tap that started the app.
			const first = Notifications.getLastNotificationResponse();
			if (first) {
				open(first);
				Notifications.clearLastNotificationResponse();
			}
			const subscription = Notifications.addNotificationResponseReceivedListener(open);
			remove = () => subscription.remove();
		});
		return () => {
			active = false;
			remove?.();
		};
	}, [router]);
}
