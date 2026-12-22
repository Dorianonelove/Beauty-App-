import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBookings, useUnread } from '@/api/queries';
import { useI18n } from '@/i18n';
import { Icon } from '@/ui/Icon';
import { fonts, useColors } from '@/ui/theme';

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const unread = useUnread('client');
  const upcoming = useBookings().data?.items.filter((b) => b.isUpcoming).length ?? 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 4,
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
          tabBarIcon: ({ color }) => <Icon name="search" color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{ title: t('Лента'), tabBarIcon: ({ color }) => <Icon name="wall" color={String(color)} /> }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t('Записи'),
          tabBarIcon: ({ color }) => <Icon name="calendar" color={String(color)} />,
          ...(upcoming > 0 ? { tabBarBadge: upcoming } : {}),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('Профиль'),
          tabBarIcon: ({ color }) => <Icon name="user" color={String(color)} />,
          ...(unread > 0 ? { tabBarBadge: unread } : {}),
        }}
      />
    </Tabs>
  );
}
