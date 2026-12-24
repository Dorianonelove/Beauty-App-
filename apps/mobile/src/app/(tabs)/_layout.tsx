import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBookings, usePendingRequests, useUnread } from '@/api/queries';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Icon, type IconName } from '@/ui/Icon';
import { fonts, useColors } from '@/ui/theme';

export default function TabsLayout() {
	const colors = useColors();
	const insets = useSafeAreaInsets();
	const { t } = useI18n();
	const isMaster = useSession().me?.isMaster === true;
	const requests = usePendingRequests(isMaster).data?.items.length ?? 0;
	const unread = useUnread('client') + useUnread('master') + requests;
	const upcoming = useBookings().data?.items.filter((b) => b.isUpcoming).length ?? 0;
	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: colors.accent,
				tabBarInactiveTintColor: colors.muted,
				tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
				tabBarStyle: {
					height: 68 + insets.bottom,
					paddingTop: 6,
					backgroundColor: colors.background,
					borderTopColor: colors.line,
				},
				tabBarBadgeStyle: { backgroundColor: colors.button, color: colors.onButton },
				sceneStyle: { backgroundColor: colors.background },
			}}
		>
			<Tabs.Screen
				name="index"
				options={{
					title: t('Поиск'),
					tabBarIcon: ({ focused }) => <TabIcon name="search" focused={focused} />,
				}}
			/>
			<Tabs.Screen
				name="feed"
				options={{
					title: t('Лента'),
					tabBarIcon: ({ focused }) => <TabIcon name="wall" focused={focused} />,
				}}
			/>
			<Tabs.Screen
				name="bookings"
				options={{
					title: t('Записи'),
					tabBarIcon: ({ focused }) => <TabIcon name="calendar" focused={focused} />,
					...(upcoming > 0 ? { tabBarBadge: upcoming } : {}),
				}}
			/>
			<Tabs.Screen
				name="profile"
				options={{
					title: t('Профиль'),
					tabBarIcon: ({ focused }) => <TabIcon name="user" focused={focused} />,
					...(unread > 0 ? { tabBarBadge: unread } : {}),
				}}
			/>
		</Tabs>
	);
}

/** The open tab is marked by shape as well as colour. */
function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
	const colors = useColors();
	return (
		<View style={[styles.pill, focused && { backgroundColor: colors.button }]}>
			<Icon name={name} color={focused ? colors.onButton : colors.muted} />
		</View>
	);
}

const styles = StyleSheet.create({
	pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
