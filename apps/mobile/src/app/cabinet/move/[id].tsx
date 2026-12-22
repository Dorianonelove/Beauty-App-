import type { MasterBooking, OfferedSlot } from '@beauty/contract';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAvailability, useCalendarMutation, useMasterBooking } from '@/api/queries';
import { SlotPicker } from '@/features/SlotPicker';
import { useServiceNames } from '@/features/ServicePicker';
import { capitalize, useI18n } from '@/i18n';
import { Button } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function MoveVisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const { t, when } = useI18n();
  const namesOf = useServiceNames();
  const booking = useMasterBooking(id);
  const availability = useAvailability(`/master/bookings/${id}/availability`, {});
  const [slot, setSlot] = useState<OfferedSlot | null>(null);
  const move = useCalendarMutation((startsAt: string) =>
    api.post<MasterBooking>(`/master/bookings/${id}/reschedule`, { startsAt }),
  );
  const error = booking.error ?? availability.error;
  return (
    <Screen
      title={t('Перенос записи')}
      footer={
        <>
          <ActionError error={move.error} />
          <Button
            title={
              slot && availability.data
                ? `${t('Перенести')}: ${when(slot, availability.data.today)}`
                : t('Выберите время')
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
          <View>
            <Text variant="strong">{booking.data.client.name}</Text>
            <Text>{namesOf(booking.data)}</Text>
            <Text variant="small">{capitalize(when(booking.data, availability.data.today))}</Text>
          </View>
          <Text>{t('Сначала договоритесь с клиенткой о новом времени.')}</Text>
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
