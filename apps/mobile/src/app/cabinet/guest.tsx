import { type GuestBookingBody, type MasterBooking, personName } from '@beauty/contract';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useCalendarMutation, useMasterDay, useMyMaster } from '@/api/queries';
import { capitalize, dayLabel, duration, fullDate, normalizePhone } from '@/lib/format';
import { timeOptions } from '@/lib/schedule';
import { Button, Chip, Field } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

const TIMES = timeOptions('07:00', '22:30');

/** For a client who called or wrote. The master may choose any time that has no other visit. */
export default function GuestBookingScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const goBack = useGoBack();
  const master = useMyMaster();
  const day = useMasterDay(date, true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState<string>();
  const [time, setTime] = useState<string>();
  // One key per opened form: a repeated press never makes a second visit.
  const [idempotencyKey] = useState(() => randomUUID());
  const save = useCalendarMutation((body: GuestBookingBody) =>
    api.post<MasterBooking>('/master/bookings', body),
  );

  const service = master.data?.services.find((s) => s.id === serviceId) ?? master.data?.services[0];
  const guestPhone = phone.trim() ? normalizePhone(phone) : null;
  const ready = service && time && personName.safeParse(name).success && (!phone.trim() || guestPhone);
  const isFree = (t: string) =>
    day.data !== undefined &&
    (day.data.date > day.data.today || t > day.data.now) &&
    !day.data.bookings.some((b) => b.time <= t && t < b.endTime);
  const error = master.error ?? day.error;
  return (
    <Screen
      title="Записать клиентку"
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title="Записать"
            disabled={!ready}
            loading={save.isPending}
            onPress={() => {
              if (!service || !time) return;
              const body = {
                serviceId: service.id,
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
      <Text variant="strong">{capitalize(day.data ? dayLabel(date, day.data.today) : fullDate(date))}</Text>
      <Field label="Имя клиентки" value={name} onChangeText={setName} maxLength={60} />
      <Field
        label="Телефон, если есть"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={24}
        hint="Его видите только вы."
      />
      {error ? (
        <Failure error={error} onRetry={() => void Promise.all([master.refetch(), day.refetch()])} />
      ) : null}
      {master.data && day.data ? (
        <>
          <Text variant="heading">Услуга</Text>
          <View style={styles.chips}>
            {master.data.services.map((s) => (
              <Chip
                key={s.id}
                title={`${s.title}, ${duration(s.durationMin)}`}
                selected={s.id === service?.id}
                onPress={() => setServiceId(s.id)}
              />
            ))}
          </View>
          <Text variant="heading">Время</Text>
          <View style={styles.chips}>
            {TIMES.filter(isFree).map((t) => (
              <Chip key={t} title={t} selected={t === time} onPress={() => setTime(t)} />
            ))}
          </View>
        </>
      ) : error ? null : (
        <Loading />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
