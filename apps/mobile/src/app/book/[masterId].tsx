import { type ClientBooking, discounted } from '@beauty/contract';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api, ApiError } from '@/api/client';
import {
  useAvailability,
  useBookings,
  useCalendarMutation,
  useCreateBooking,
  useMaster,
} from '@/api/queries';
import { Avatar, Place } from '@/features/MasterViews';
import { ServiceList, useServiceNames } from '@/features/ServicePicker';
import { SlotPicker } from '@/features/SlotPicker';
import { WaitButton } from '@/features/WaitButton';
import { capitalize, useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

const MAX_SERVICES = 10;

type Params = {
  masterId: string;
  /** What to tick at the start: exact services joined by a comma, or the first one of a category. */
  serviceId?: string;
  category?: string;
  startsAt?: string;
  bookingId?: string;
};

/** One screen for a new booking and, with `bookingId`, for moving an existing one. */
export default function BookScreen() {
  const params = useLocalSearchParams<Params>();
  const router = useRouter();
  const { me } = useSession();
  const { t, when, duration, money } = useI18n();
  const toast = useToast();
  const namesOf = useServiceNames();
  const master = useMaster(params.masterId);
  const bookings = useBookings();
  const moving = bookings.data?.items.find((b) => b.id === params.bookingId);

  const offered = master.data?.services ?? [];
  const [picked, setPicked] = useState<string[] | null>(null);
  const asked = params.serviceId?.split(',') ?? [];
  const suggested = offered.filter((s) => asked.includes(s.id));
  if (suggested.length === 0) {
    const first = offered.find((s) => s.category === params.category) ?? offered[0];
    if (first) suggested.push(first);
  }
  const chosenIds = picked ?? suggested.map((s) => s.id);
  const chosen = moving ? moving.services : offered.filter((s) => chosenIds.includes(s.id));
  const serviceIds = chosen.map((s) => s.id);
  const durationMin = chosen.reduce((sum, s) => sum + s.durationMin, 0);

  const availability = useAvailability(
    (params.bookingId ? moving : serviceIds.length) ? `/masters/${params.masterId}/availability` : null,
    moving ? { rescheduleBookingId: moving.id } : { serviceIds },
  );
  // Times of the previous set of services stay on the screen for a moment, but cannot be booked.
  const counting = availability.isPlaceholderData || chosen.length === 0;
  const [startsAt, setStartsAt] = useState<string | null>(params.startsAt ?? null);
  const slot = counting
    ? null
    : (availability.data?.days.flatMap((d) => d.slots).find((s) => s.startsAt === startsAt) ?? null);

  const create = useCreateBooking();
  const move = useCalendarMutation((to: string) =>
    api.post<ClientBooking>(`/bookings/${params.bookingId}/reschedule`, { startsAt: to }),
  );
  const action = params.bookingId ? move : create;

  // The key lives as long as the choice does: pressing the button again after a lost connection
  // repeats the same request instead of making a second booking.
  const attempt = useRef<{ choice: string; key: string } | null>(null);
  const afterLogin = useRef(false);

  function submit() {
    if (!slot) return;
    const onError = (error: Error) => {
      if (error instanceof ApiError && error.code === 'slot_taken') setStartsAt(null);
    };
    if (params.bookingId) {
      move.mutate(slot.startsAt, {
        onError,
        onSuccess: () => {
          toast(t('Запись перенесена'));
          router.dismissTo('/bookings');
        },
      });
      return;
    }
    if (!me?.name) {
      afterLogin.current = true;
      router.push('/login');
      return;
    }
    const choice = `${serviceIds.join()}|${slot.startsAt}`;
    if (attempt.current?.choice !== choice) attempt.current = { choice, key: randomUUID() };
    create.mutate(
      { serviceIds, startsAt: slot.startsAt, idempotencyKey: attempt.current.key },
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
  const title = t(params.bookingId ? 'Перенос записи' : 'Запись');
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

  const currency = moving?.currency ?? master.data.currency;
  const full = chosen.reduce((sum, s) => sum + s.priceMinor, 0);
  const total = chosen.reduce((sum, s) => sum + discounted(s.priceMinor, slot?.discountPercent ?? 0), 0);
  return (
    <Screen
      title={title}
      footer={
        <>
          <ActionError error={action.error} />
          <View style={styles.total}>
            <View style={styles.fill}>
              <Text>
                {chosen.length === 0
                  ? t('Выберите услугу')
                  : slot && availability.data
                    ? capitalize(when(slot, availability.data.today))
                    : t('Выберите время')}
              </Text>
              {durationMin ? <Text variant="small">{duration(durationMin)}</Text> : null}
            </View>
            {total < full ? (
              <Text variant="small" style={{ textDecorationLine: 'line-through' }}>
                {money(full, currency)}
              </Text>
            ) : null}
            {chosen.length ? <Text variant="heading">{money(total, currency)}</Text> : null}
          </View>
          <Button
            title={t(params.bookingId ? 'Перенести' : 'Записаться')}
            disabled={!slot}
            loading={action.isPending}
            onPress={submit}
          />
        </>
      }
    >
      <View style={styles.total}>
        <Avatar id={master.data.id} name={master.data.name} />
        <View style={styles.fill}>
          <Text variant="strong">{master.data.name}</Text>
          <Place address={master.data.address} distanceKm={master.data.distanceKm} />
        </View>
      </View>
      {moving ? (
        <View>
          <Text variant="strong">{namesOf(moving)}</Text>
          <Text variant="small">{capitalize(when(moving, bookings.data!.today))}</Text>
        </View>
      ) : (
        <View>
          <Text variant="heading">{t('Услуги')}</Text>
          <Text variant="small">{t('Можно выбрать несколько услуг')}</Text>
          <ServiceList
            services={offered}
            selected={serviceIds}
            onPress={(id) =>
              setPicked(
                serviceIds.includes(id)
                  ? serviceIds.filter((x) => x !== id)
                  : [...serviceIds, id].slice(0, MAX_SERVICES),
              )
            }
          />
        </View>
      )}
      {availability.data && chosen.length ? (
        <SlotPicker
          availability={availability.data}
          selected={slot}
          onSelect={(next) => setStartsAt(next?.startsAt ?? null)}
          {...(moving
            ? {}
            : {
                whenFull: (date) => (
                  <WaitButton masterId={params.masterId} date={date} durationMin={durationMin} />
                ),
              })}
        />
      ) : failure ? (
        <Failure error={failure} onRetry={() => void availability.refetch()} />
      ) : chosen.length ? (
        <Loading />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
