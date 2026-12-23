import type { ClientBooking } from '@beauty/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import {
  useBookings,
  useCalendarMutation,
  useConfig,
  useToggleWait,
  useUnread,
  useWaitlist,
} from '@/api/queries';
import { ContactButtons } from '@/features/ContactButtons';
import { Avatar, Place } from '@/features/MasterViews';
import { useServiceNames } from '@/features/ServicePicker';
import { addDays, capitalize, useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, Field, LinkButton, MenuRow } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

type Dialog = { kind: 'cancel' | 'dispute'; booking: ClientBooking };

export default function BookingsScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { me } = useSession();
  const bookings = useBookings();
  const waitlist = useWaitlist();
  const unread = useUnread('client');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  if (!me) {
    return (
      <Screen>
        <Text variant="title">{t('Мои записи')}</Text>
        <Box>
          <Text>{t('Войдите, чтобы записываться и сохранять мастеров.')}</Text>
          <Button title={t('Войти')} compact onPress={() => router.push('/login')} />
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
    <Screen
      refreshing={bookings.isRefetching}
      onRefresh={() => void Promise.all([bookings.refetch(), waitlist.refetch()])}
    >
      <View>
        <Text variant="title">{t('Мои записи')}</Text>
        <MenuRow
          icon="talk"
          title={t('Сообщения')}
          badge={unread}
          onPress={() => router.push({ pathname: '/chats/[side]', params: { side: 'client' } })}
        />
      </View>
      {bookings.error ? <Failure error={bookings.error} onRetry={() => void bookings.refetch()} /> : null}
      {bookings.isPending ? <Loading /> : null}
      {bookings.data ? (
        <>
          <Waits />
          <Refill items={items} today={bookings.data.today} />
          <Text variant="heading">{t('Предстоящие')}</Text>
          {upcoming.length ? (
            upcoming.map(card)
          ) : (
            <Box>
              <Text variant="strong">{t('Пока нет записей')}</Text>
              <Text variant="small">{t('Выберите мастера, и запись появится здесь.')}</Text>
              <Button title={t('Найти мастера')} compact onPress={() => router.navigate('/')} />
            </Box>
          )}
          {past.length ? <Text variant="heading">{t('Прошедшие')}</Text> : null}
          {past.map(card)}
        </>
      ) : null}
      {dialog?.kind === 'cancel' ? <CancelSheet booking={dialog.booking} onClose={close} /> : null}
      {dialog?.kind === 'dispute' ? <DisputeSheet booking={dialog.booking} onClose={close} /> : null}
    </Screen>
  );
}

/** Days the client is waiting for, with the time that has become free. */
function Waits() {
  const router = useRouter();
  const { t, day, when } = useI18n();
  const { data } = useWaitlist();
  const toggle = useToggleWait();
  if (!data?.items.length) return null;
  return (
    <>
      <Text variant="heading">{t('Вы в листе ожидания')}</Text>
      {data.items.map(({ master, date, slot }) => (
        <Box key={`${master.id}${date}`}>
          <View style={styles.row}>
            <Avatar id={master.id} name={master.name} />
            <View style={styles.fill}>
              <Text variant="strong">{master.name}</Text>
              <Text variant="small">{capitalize(day(date, data.today))}</Text>
            </View>
          </View>
          {slot ? (
            <>
              <Tag tone="ok" title={t('Свободно: {0}', when(slot, data.today))} />
              <Button
                title={t('Записаться')}
                compact
                onPress={() =>
                  router.push({
                    pathname: '/book/[masterId]',
                    params: { masterId: master.id, startsAt: slot.startsAt },
                  })
                }
              />
            </>
          ) : (
            <Tag title={t('Нет мест')} />
          )}
          <LinkButton
            title={t('Больше не ждать')}
            onPress={() => toggle.mutate({ masterId: master.id, date, durationMin: null })}
          />
        </Box>
      ))}
      <ActionError error={toggle.error} />
    </>
  );
}

const REFILL_FROM_DAYS = 14;
const REFILL_UNTIL_DAYS = 60;

/** A manicure lasts about three weeks, so a repeat is offered when the time comes. */
function Refill({ items, today }: { items: ClientBooking[]; today: string }) {
  const { t, date } = useI18n();
  const repeat = useRepeat();
  const isNails = (b: ClientBooking) => b.services.some((s) => s.category === 'nails');
  if (items.some((b) => b.isUpcoming && isNails(b))) return null;
  const last = items
    .filter((b) => b.status === 'completed' && isNails(b) && b.master.isAvailable)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!last || last.date > addDays(today, -REFILL_FROM_DAYS)) return null;
  if (last.date < addDays(today, -REFILL_UNTIL_DAYS)) return null;
  return (
    <Box tone="pink">
      <Text variant="strong" color="onPink">
        {t('Пора на коррекцию')}
      </Text>
      <Text color="onPink">
        {t(
          'Последний визит: {0}. Маникюр обычно обновляют через 3 недели.',
          date(last.date, { day: 'numeric', month: 'long' }),
        )}
      </Text>
      <Button title={t('Повторить запись')} compact onPress={() => repeat(last)} />
    </Box>
  );
}

function useRepeat() {
  const router = useRouter();
  return (b: ClientBooking) =>
    router.push({
      pathname: '/book/[masterId]',
      params: { masterId: b.master.id, serviceId: b.services.map((s) => s.id).join() },
    });
}

function StatusTag({ booking: b }: { booking: ClientBooking }) {
  const { t } = useI18n();
  if (b.expired) return <Tag title={t('Мастер не ответил вовремя')} />;
  switch (b.status) {
    case 'pending':
      return <Tag tone="pink" title={t('Ждёт ответа мастера')} />;
    case 'cancelled_by_client':
      return <Tag title={t('Вы отменили')} />;
    case 'cancelled_by_master':
      return <Tag title={t('Мастер отменил')} />;
    case 'no_show':
      return (
        <Tag
          tone="pink"
          title={t(b.disputed ? 'Неявка оспорена, проверяем' : 'Мастер отметил, что вы не пришли')}
        />
      );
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
  const { t, when, money, duration, decimal } = useI18n();
  const namesOf = useServiceNames();
  const repeat = useRepeat();
  const { master, can, review } = b;
  return (
    <Box>
      <Pressable
        role="link"
        disabled={!master.isAvailable}
        onPress={() => router.push({ pathname: '/master/[ref]', params: { ref: master.id } })}
        style={styles.row}
      >
        <Avatar id={master.id} name={master.name || '–'} />
        <View style={styles.fill}>
          <Text variant="strong">{namesOf(b)}</Text>
          <Text variant="small">{master.name || t('Аккаунт удалён')}</Text>
        </View>
        <Text variant="strong">{money(b.priceMinor, b.currency)}</Text>
      </Pressable>
      <View>
        <Text variant="strong">{capitalize(when(b, today))}</Text>
        <Text variant="small">{duration(b.durationMin)}</Text>
        {master.address ? <Place address={master.address} distanceKm={null} /> : null}
      </View>
      <StatusTag booking={b} />
      {b.discountPercent > 0 ? <Tag tone="pink" title={`−${b.discountPercent}%`} /> : null}
      {review ? (
        <Text>
          {t('Ваша оценка: {0}', decimal((review.quality + review.cleanliness + review.punctuality) / 3))}
        </Text>
      ) : null}
      {can.review ? (
        <Button
          title={t('Оценить визит')}
          compact
          onPress={() => router.push({ pathname: '/review/[id]', params: { id: b.id } })}
        />
      ) : null}
      {b.isUpcoming && master.isAvailable ? (
        <ContactButtons masterId={master.id} phone={master.phone} />
      ) : null}
      {can.reschedule ? (
        <Button
          title={t('Перенести')}
          compact
          kind="secondary"
          onPress={() =>
            router.push({ pathname: '/book/[masterId]', params: { masterId: master.id, bookingId: b.id } })
          }
        />
      ) : null}
      {can.cancel ? <LinkButton title={t('Отменить')} danger onPress={() => onDialog('cancel')} /> : null}
      {can.dispute ? (
        <LinkButton title={t('Это ошибка, визит был')} onPress={() => onDialog('dispute')} />
      ) : null}
      {!b.isUpcoming && master.isAvailable ? (
        <LinkButton title={t('Повторить запись')} onPress={() => repeat(b)} />
      ) : null}
      {b.status === 'cancelled_by_master' ? (
        <LinkButton title={t('Найти мастера')} onPress={() => router.navigate('/')} />
      ) : null}
    </Box>
  );
}

function CancelSheet({ booking, onClose }: { booking: ClientBooking; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const namesOf = useServiceNames();
  const hours = useConfig().data?.rules.lateCancelHours ?? 12;
  const cancel = useCalendarMutation(() => api.post<ClientBooking>(`/bookings/${booking.id}/cancel`));
  return (
    <Sheet title={t('Отменить запись?')} onClose={onClose}>
      <Text variant="strong">{namesOf(booking)}</Text>
      <Text>{t('Время сразу станет свободным для других.')}</Text>
      {booking.cancelIsLate ? (
        <Text>{t('До визита меньше {0} ч, поэтому отмена немного снизит вашу надёжность.', hours)}</Text>
      ) : null}
      <ActionError error={cancel.error} />
      <Button
        title={t('Да, отменить')}
        kind="danger"
        loading={cancel.isPending}
        onPress={() =>
          cancel.mutate(undefined, {
            onSuccess: () => {
              toast(t('Запись отменена'));
              onClose();
            },
          })
        }
      />
      <Button title={t('Оставить запись')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function DisputeSheet({ booking, onClose }: { booking: ClientBooking; onClose: () => void }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const dispute = useCalendarMutation(() =>
    api.post<ClientBooking>(`/bookings/${booking.id}/dispute`, { text }),
  );
  return (
    <Sheet title={t('Это ошибка, визит был')} onClose={onClose}>
      <Text>{t('Расскажите, как всё было. Пока мы разбираемся, на вашу надёжность это не влияет.')}</Text>
      <Field label={t('Что произошло')} value={text} onChangeText={setText} multiline maxLength={1000} />
      <ActionError error={dispute.error} />
      <Button
        title={t('Отправить')}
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
