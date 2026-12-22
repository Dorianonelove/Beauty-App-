import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useBookings, useConfig } from '@/api/queries';
import { capitalize, dayLabel, money, plural } from '@/lib/format';
import { Button } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export default function BookedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const bookings = useBookings();
  const hours = useConfig().data?.rules.manualConfirmHours ?? 2;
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
  return (
    <Screen
      footer={
        <>
          <Button title="Мои записи" onPress={() => router.dismissTo('/bookings')} />
          <Button title="На главную" kind="secondary" onPress={() => router.dismissTo('/')} />
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: 14, paddingTop: 40 }}>
        <View style={{ backgroundColor: colors.button, borderRadius: 56, padding: 26 }}>
          <Icon name="check" size={60} color={colors.onButton} />
        </View>
        <Text variant="title" style={{ textAlign: 'center' }}>
          {pending ? 'Заявка отправлена' : 'Вы записаны'}
        </Text>
        <Text variant="strong" style={{ fontSize: 18 }}>
          {capitalize(dayLabel(booking.date, bookings.data!.today))} в {booking.time}
        </Text>
        <Text style={{ textAlign: 'center' }}>
          {booking.serviceTitle}
          {'\n'}
          {booking.master.name}
          {booking.master.address ? `\n${booking.master.address}` : ''}
        </Text>
        <Text variant="heading">{money(booking.priceMinor, booking.currency)}</Text>
        <Text variant="small" style={{ textAlign: 'center' }}>
          {pending
            ? `Мастер ответит в течение ${hours === 1 ? 'часа' : plural(hours, 'часа', 'часов', 'часов')}. Время пока закреплено за вами.`
            : 'Оплата мастеру после визита. Перенести или отменить можно в разделе «Записи».'}
        </Text>
      </View>
    </Screen>
  );
}
