import { type GuestBookingBody, type MasterBooking, personName } from '@beauty/contract';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { api } from '@/api/client';
import { useCalendarMutation, useMasterDay, useMyMaster } from '@/api/queries';
import { PhoneField } from '@/features/PhoneField';
import { ServiceList } from '@/features/ServicePicker';
import { capitalize, useI18n } from '@/i18n';
import { timeOptions } from '@/lib/schedule';
import { Button, Chip, Field } from '@/ui/controls';
import { ActionError, Chips, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

const TIMES = timeOptions('07:00', '22:30');

/** For a client who called or wrote. The master may choose any time that has no other visit. */
export default function GuestBookingScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const goBack = useGoBack();
  const { t, day: dayName, fullDate } = useI18n();
  const master = useMyMaster();
  const day = useMasterDay(date, true);
  const [name, setName] = useState('');
  const [{ phone, guestPhone }, setTyped] = useState<{ phone: string; guestPhone: string | null }>({
    phone: '',
    guestPhone: null,
  });
  const [picked, setPicked] = useState<string[]>([]);
  const [time, setTime] = useState<string>();
  // One key per opened form: a repeated press never makes a second visit.
  const [idempotencyKey] = useState(() => randomUUID());
  const save = useCalendarMutation((body: GuestBookingBody) =>
    api.post<MasterBooking>('/master/bookings', body),
  );

  const ready =
    picked.length > 0 && time && personName.safeParse(name).success && (!phone.trim() || guestPhone);
  const isFree = (at: string) =>
    day.data !== undefined &&
    (day.data.date > day.data.today || at > day.data.now) &&
    !day.data.bookings.some((b) => b.time <= at && at < b.endTime);
  const error = master.error ?? day.error;
  return (
    <Screen
      title={t('Записать клиентку')}
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title={t('Записать')}
            disabled={!ready}
            loading={save.isPending}
            onPress={() => {
              if (!time) return;
              const body = {
                serviceIds: picked,
                date,
                time,
                guestName: name.trim(),
                guestPhone,
                idempotencyKey,
              };
              save.mutate(body, { onSuccess: goBack });
            }}
          />
        </>
      }
    >
      <Text variant="strong">{day.data ? capitalize(dayName(date, day.data.today)) : fullDate(date)}</Text>
      <Field label={t('Имя')} value={name} onChangeText={setName} maxLength={60} />
      <PhoneField
        value={phone}
        onChange={(text, next) => setTyped({ phone: text, guestPhone: next })}
        hint={t('Можно не заполнять. Его видите только вы.')}
      />
      {error ? (
        <Failure error={error} onRetry={() => void Promise.all([master.refetch(), day.refetch()])} />
      ) : null}
      {master.data && day.data ? (
        <>
          <Text variant="heading">{t('Услуги')}</Text>
          <ServiceList
            services={master.data.services}
            selected={picked}
            onPress={(id) =>
              setPicked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id].slice(0, 10)))
            }
          />
          <Text variant="heading">{t('Время')}</Text>
          <Chips>
            {TIMES.filter(isFree).map((at) => (
              <Chip key={at} title={at} selected={at === time} onPress={() => setTime(at)} />
            ))}
          </Chips>
        </>
      ) : error ? null : (
        <Loading />
      )}
    </Screen>
  );
}
