import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useBookings, useConfig } from '@/api/queries';
import { Place } from '@/features/MasterViews';
import { useServiceNames } from '@/features/ServicePicker';
import { capitalize, useI18n } from '@/i18n';
import { Button } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export default function BookedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const { t, when, duration, money } = useI18n();
  const namesOf = useServiceNames();
  const bookings = useBookings();
  const hours = useConfig().data?.rules.manualConfirmHours;
  const booking = bookings.data?.items.find((b) => b.id === id);
  if (!booking) {
    return (
      <Screen>
        {bookings.error ? (
          <Failure error={bookings.error} onRetry={() => void bookings.refetch()} />
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }
  const pending = booking.status === 'pending';
  const center = { textAlign: 'center' } as const;
  return (
    <Screen
      footer={
        <>
          <Button title={t('Мои записи')} onPress={() => router.dismissTo('/bookings')} />
          <Button title={t('На главную')} kind="secondary" onPress={() => router.dismissTo('/')} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 14, paddingTop: 40 }}>
        <View style={{ backgroundColor: colors.button, borderRadius: 56, padding: 26 }}>
          <Icon name="check" size={60} color={colors.onButton} />
        </View>
        <Text variant="title" style={center}>
          {t(pending ? 'Заявка отправлена' : 'Вы записаны')}
        </Text>
        <Text variant="strong" style={[center, { fontSize: 18, lineHeight: 25 }]}>
          {capitalize(when(booking, bookings.data!.today))}
        </Text>
        <View style={{ alignItems: 'center' }}>
          <Text style={center}>{namesOf(booking)}</Text>
          <Text variant="small">{duration(booking.durationMin)}</Text>
          <Text>{booking.master.name}</Text>
          <Place address={booking.master.address} distanceKm={null} />
        </View>
        <Text variant="heading">{money(booking.priceMinor, booking.currency)}</Text>
        <Text variant="small" style={center}>
          {pending
            ? t('Мастер ответит в течение {0} ч. Время пока закреплено за вами.', hours ?? 2)
            : t('Оплата мастеру после визита')}
        </Text>
      </View>
    </Screen>
  );
}
