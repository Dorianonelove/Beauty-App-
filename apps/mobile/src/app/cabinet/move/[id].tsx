import type { MasterBooking, Slot } from '@beauty/contract';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { api } from '@/api/client';
import { useAvailability, useCalendarMutation, useMasterBooking } from '@/api/queries';
import { SlotPicker } from '@/features/SlotPicker';
import { dayLabel } from '@/lib/format';
import { Button } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function MoveVisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const booking = useMasterBooking(id);
  const availability = useAvailability(`/master/bookings/${id}/availability`, {});
  const [slot, setSlot] = useState<Slot | null>(null);
  const move = useCalendarMutation((startsAt: string) =>
    api.post<MasterBooking>(`/master/bookings/${id}/reschedule`, { startsAt }),
  );
  const error = booking.error ?? availability.error;
  return (
    <Screen
      title="Перенос записи"
      footer={
        <>
          <ActionError error={move.error} />
          <Button
            title={
              slot && availability.data
                ? `Перенести: ${dayLabel(slot.date, availability.data.today)} в ${slot.time}`
                : 'Выберите время'
            }
            disabled={!slot}
            loading={move.isPending}
            onPress={() =>
              slot && move.mutate(slot.startsAt, { onSuccess: goBack, onError: () => setSlot(null) })
            }
          />
        </>
      }
    >
      {booking.data && availability.data ? (
        <>
          <Text>
            {booking.data.client.name}, {booking.data.serviceTitle}. Сейчас{' '}
            {dayLabel(booking.data.date, availability.data.today)} в {booking.data.time}. Договоритесь с
            клиенткой о новом времени заранее.
          </Text>
          <SlotPicker availability={availability.data} selected={slot} onSelect={setSlot} />
        </>
      ) : error ? (
        <Failure
          error={error}
          onRetry={() => void Promise.all([booking.refetch(), availability.refetch()])}
        />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}
