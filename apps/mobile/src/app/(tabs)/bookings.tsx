import type { ClientBooking } from '@beauty/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useBookings, useCalendarMutation, useConfig } from '@/api/queries';
import { Avatar, Rating } from '@/features/MasterViews';
import { capitalize, dayLabel, money, plural } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Button, Field, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';

type Dialog = { kind: 'cancel' | 'dispute'; booking: ClientBooking };

export default function BookingsScreen() {
  const router = useRouter();
  const { me } = useSession();
  const bookings = useBookings();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  if (!me) {
    return (
      <Screen>
        <Text variant="title">Мои записи</Text>
        <Box>
          <Text>Войдите по номеру телефона, чтобы увидеть свои записи.</Text>
          <Button title="Войти" compact onPress={() => router.push('/login')} />
        </Box>
      </Screen>
    );
  }
  const items = bookings.data?.items ?? [];
  const upcoming = items.filter((b) => b.isUpcoming);
  const past = items.filter((b) => !b.isUpcoming);
  const card = (b: ClientBooking) => (
    <BookingCard
      key={b.id}
      booking={b}
      today={bookings.data!.today}
      onDialog={(kind) => setDialog({ kind, booking: b })}
    />
  );
  return (
    <Screen refreshing={bookings.isRefetching} onRefresh={() => void bookings.refetch()}>
      <Text variant="title">Мои записи</Text>
      {bookings.error ? <Failure error={bookings.error} onRetry={() => void bookings.refetch()} /> : null}
      {bookings.isPending ? <Loading /> : null}
      {bookings.data ? (
        <>
          <Text variant="heading">Предстоящие</Text>
          {upcoming.length ? (
            upcoming.map(card)
          ) : (
            <Box>
              <Text variant="strong">Пока нет записей</Text>
              <Text variant="small">Выберите мастера, и запись появится здесь.</Text>
              <Button title="Найти мастера" compact onPress={() => router.navigate('/')} />
            </Box>
          )}
          {past.length ? <Text variant="heading">Прошедшие</Text> : null}
          {past.map(card)}
        </>
      ) : null}
      {dialog?.kind === 'cancel' ? <CancelSheet booking={dialog.booking} onClose={close} /> : null}
      {dialog?.kind === 'dispute' ? <DisputeSheet booking={dialog.booking} onClose={close} /> : null}
    </Screen>
  );
}

function statusTag(b: ClientBooking) {
  if (b.expired) return <Tag title="Мастер не ответил вовремя" />;
  switch (b.status) {
    case 'pending':
      return <Tag tone="pink" title="Ждёт ответа мастера" />;
    case 'cancelled_by_client':
      return <Tag title="Вы отменили" />;
    case 'cancelled_by_master':
      return <Tag title="Мастер отменил" />;
    case 'no_show':
      return <Tag tone="pink" title={b.disputed ? 'Неявка оспорена, проверяем' : 'Мастер отметил неявку'} />;
    default:
      return null;
  }
}

interface CardProps {
  booking: ClientBooking;
  today: string;
  onDialog: (kind: Dialog['kind']) => void;
}
function BookingCard({ booking: b, today, onDialog }: CardProps) {
  const router = useRouter();
  const { master, can, review } = b;
  const openMaster = () => router.push({ pathname: '/master/[ref]', params: { ref: master.id } });
  return (
    <Box>
      <Pressable role="link" disabled={!master.isAvailable} onPress={openMaster} style={styles.row}>
        <Avatar id={master.id} name={master.name} />
        <View style={styles.fill}>
          <Text variant="strong">{b.serviceTitle}</Text>
          <Text variant="small">{master.name}</Text>
        </View>
        <Text variant="strong">{money(b.priceMinor, b.currency)}</Text>
      </Pressable>
      <Text variant="strong">
        {capitalize(dayLabel(b.date, today))} в {b.time}
      </Text>
      {master.address ? (
        <Text>
          {master.district}, {master.address}
        </Text>
      ) : null}
      {statusTag(b)}
      {review ? (
        <View style={styles.row}>
          <Text>Ваша оценка</Text>
          <Rating rating={(review.quality + review.cleanliness + review.punctuality) / 3} />
        </View>
      ) : null}
      {can.review ? (
        <Button
          title="Оценить визит"
          compact
          onPress={() => router.push({ pathname: '/review/[id]', params: { id: b.id } })}
        />
      ) : null}
      {can.reschedule ? (
        <Button
          title="Перенести"
          compact
          kind="secondary"
          onPress={() =>
            router.push({ pathname: '/book/[masterId]', params: { masterId: master.id, bookingId: b.id } })
          }
        />
      ) : null}
      {can.cancel ? <LinkButton title="Отменить запись" danger onPress={() => onDialog('cancel')} /> : null}
      {can.dispute ? (
        <LinkButton title="Это ошибка, я была на визите" onPress={() => onDialog('dispute')} />
      ) : null}
      {!b.isUpcoming && master.isAvailable ? (
        <LinkButton
          title="Записаться снова"
          onPress={() =>
            router.push({
              pathname: '/book/[masterId]',
              params: { masterId: master.id, serviceId: b.serviceId },
            })
          }
        />
      ) : null}
      {b.status === 'cancelled_by_master' ? (
        <LinkButton title="Найти другого мастера" onPress={() => router.navigate('/')} />
      ) : null}
    </Box>
  );
}

function CancelSheet({ booking, onClose }: { booking: ClientBooking; onClose: () => void }) {
  const hours = useConfig().data?.rules.lateCancelHours ?? 12;
  const cancel = useCalendarMutation(() => api.post<ClientBooking>(`/bookings/${booking.id}/cancel`));
  return (
    <Sheet title="Отменить запись?" visible onClose={onClose}>
      <Text>{booking.serviceTitle}. Время сразу станет свободным для других.</Text>
      {booking.cancelIsLate ? (
        <Text>
          До визита меньше {plural(hours, 'часа', 'часов', 'часов')}. Отмена бесплатная, но считается поздней
          и немного снизит вашу надёжность.
        </Text>
      ) : null}
      <ActionError error={cancel.error} />
      <Button
        title="Да, отменить"
        kind="danger"
        loading={cancel.isPending}
        onPress={() => cancel.mutate(undefined, { onSuccess: onClose })}
      />
      <Button title="Оставить запись" kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function DisputeSheet({ booking, onClose }: { booking: ClientBooking; onClose: () => void }) {
  const [text, setText] = useState('');
  const dispute = useCalendarMutation(() =>
    api.post<ClientBooking>(`/bookings/${booking.id}/dispute`, { text }),
  );
  return (
    <Sheet title="Оспорить неявку" visible onClose={onClose}>
      <Text>Расскажите, как всё было. Пока мы разбираемся, неявка не влияет на вашу надёжность.</Text>
      <Field label="Что произошло" value={text} onChangeText={setText} multiline maxLength={1000} />
      <ActionError error={dispute.error} />
      <Button
        title="Отправить"
        disabled={text.trim().length < 5}
        loading={dispute.isPending}
        onPress={() => dispute.mutate(undefined, { onSuccess: onClose })}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
