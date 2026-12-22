import type { ClientBooking, Slot } from '@beauty/contract';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, ApiError } from '@/api/client';
import {
  useAvailability,
  useBookings,
  useCalendarMutation,
  useCreateBooking,
  useMaster,
} from '@/api/queries';
import { SlotPicker } from '@/features/SlotPicker';
import { capitalize, dayLabel, duration, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Button } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

/** One screen for a new booking and, with `bookingId`, for moving an existing one. */
export default function BookScreen() {
  const params = useLocalSearchParams<{ masterId: string; serviceId?: string; bookingId?: string }>();
  const router = useRouter();
  const { me } = useSession();
  const master = useMaster(params.masterId);
  const bookings = useBookings();
  const moving = bookings.data?.items.find((b) => b.id === params.bookingId);

  const [chosenService, setChosenService] = useState(params.serviceId);
  const [slot, setSlot] = useState<Slot | null>(null);
  const services = master.data?.services ?? [];
  const service = services.find((s) => s.id === chosenService) ?? services[0];

  const availability = useAvailability(
    params.bookingId
      ? moving
        ? `/masters/${params.masterId}/availability`
        : null
      : service
        ? `/masters/${params.masterId}/availability`
        : null,
    moving
      ? { serviceId: moving.serviceId, rescheduleBookingId: moving.id }
      : service
        ? { serviceId: service.id }
        : {},
  );

  const create = useCreateBooking();
  const move = useCalendarMutation((startsAt: string) =>
    api.post<ClientBooking>(`/bookings/${params.bookingId}/reschedule`, { startsAt }),
  );
  const action = params.bookingId ? move : create;

  // The key lives as long as the choice does: pressing the button again after a lost connection
  // repeats the same request instead of making a second booking.
  const attempt = useRef<{ choice: string; key: string } | null>(null);
  const afterLogin = useRef(false);

  function submit() {
    if (!slot) return;
    const onError = (error: Error) => {
      if (error instanceof ApiError && error.code === 'slot_taken') setSlot(null);
    };
    if (params.bookingId) {
      move.mutate(slot.startsAt, { onError, onSuccess: () => router.dismissTo('/bookings') });
      return;
    }
    if (!me?.name) {
      afterLogin.current = true;
      router.push('/login');
      return;
    }
    if (!service) return;
    const choice = `${service.id}|${slot.startsAt}`;
    if (attempt.current?.choice !== choice) attempt.current = { choice, key: randomUUID() };
    create.mutate(
      { serviceId: service.id, startsAt: slot.startsAt, idempotencyKey: attempt.current.key },
      {
        onError,
        onSuccess: (booking) => router.replace({ pathname: '/booked/[id]', params: { id: booking.id } }),
      },
    );
  }

  // Signing in was a step on the way, so the booking continues by itself.
  useFocusEffect(
    useCallback(() => {
      if (!afterLogin.current) return;
      afterLogin.current = false;
      if (me?.name) submit();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the login screen closes
    }, [me]),
  );

  const failure = master.error ?? (params.bookingId ? bookings.error : null) ?? availability.error;
  const title = params.bookingId ? 'Перенос записи' : 'Запись';
  if (!master.data || (params.bookingId && !moving)) {
    return (
      <Screen title={title}>
        {failure ? (
          <Failure error={failure} onRetry={() => void Promise.all([master.refetch(), bookings.refetch()])} />
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }

  const price = moving ?? service;
  return (
    <Screen
      title={title}
      footer={
        <>
          <ActionError error={action.error} />
          <View style={styles.total}>
            <Text style={styles.fill}>
              {slot && availability.data
                ? `${capitalize(dayLabel(slot.date, availability.data.today))} в ${slot.time}`
                : 'Выберите время'}
            </Text>
            {price ? <Text variant="heading">{money(price.priceMinor, price.currency)}</Text> : null}
          </View>
          <Button
            title={params.bookingId ? 'Перенести запись' : 'Записаться'}
            disabled={!slot}
            loading={action.isPending}
            onPress={submit}
          />
        </>
      }
    >
      <View>
        <Text variant="strong">{master.data.name}</Text>
        <Text variant="small">{master.data.district}</Text>
      </View>
      {moving ? (
        <Text>
          {moving.serviceTitle}, сейчас {dayLabel(moving.date, bookings.data?.today ?? moving.date)} в{' '}
          {moving.time}
        </Text>
      ) : (
        <View>
          <Text variant="heading">Услуга</Text>
          {services.map((s) => (
            <ServiceOption
              key={s.id}
              title={s.title}
              details={duration(s.durationMin)}
              price={money(s.priceMinor, s.currency)}
              selected={s.id === service?.id}
              onPress={() => {
                setChosenService(s.id);
                setSlot(null);
              }}
            />
          ))}
        </View>
      )}
      {availability.data ? (
        <SlotPicker availability={availability.data} selected={slot} onSelect={setSlot} />
      ) : failure ? (
        <Failure error={failure} onRetry={() => void availability.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

interface OptionProps {
  title: string;
  details: string;
  price: string;
  selected: boolean;
  onPress: () => void;
}
function ServiceOption({ title, details, price, selected, onPress }: OptionProps) {
  const colors = useColors();
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={`${title}, ${details}, ${price}`}
      onPress={onPress}
      style={[styles.option, { borderColor: colors.line }]}
    >
      <View
        style={[
          styles.radio,
          { borderColor: selected ? colors.accent : colors.muted, borderWidth: selected ? 7 : 2 },
        ]}
      />
      <View style={styles.fill}>
        <Text variant="strong">{title}</Text>
        <Text variant="small">{details}</Text>
      </View>
      <Text variant="strong">{price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 62,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  radio: { width: 24, height: 24, borderRadius: 12 },
});
