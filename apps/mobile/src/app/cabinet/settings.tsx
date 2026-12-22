import { type MasterSettingsBody, masterSettingsBody, type MyMaster } from '@beauty/contract';
import { useState } from 'react';
import { api } from '@/api/client';
import { useConfig, useMyMaster, useSaveMaster } from '@/api/queries';
import { askLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { Button, Checkbox, Field } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function SettingsScreen() {
  const { me } = useSession();
  const config = useConfig();
  const master = useMyMaster();
  const city = config.data?.cities[0];
  if (city && me && (master.data || !me.isMaster)) {
    const initial = master.data ?? {
      name: me.name ?? '',
      cityId: city.id,
      about: '',
      district: '',
      address: '',
      location: null,
      kidsAllowed: false,
      parking: false,
      sterileTools: false,
      manualConfirmation: false,
    };
    return <SettingsForm initial={initial} confirmHours={config.data!.rules.manualConfirmHours} />;
  }
  const error = config.error ?? master.error;
  return (
    <Screen title="О себе и адрес">
      {error ? (
        <Failure error={error} onRetry={() => void Promise.all([config.refetch(), master.refetch()])} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function SettingsForm({ initial, confirmHours }: { initial: MasterSettingsBody; confirmHours: number }) {
  const goBack = useGoBack();
  const { me, setMe } = useSession();
  // The saved profile has more fields than this form is allowed to send back.
  const [form, setForm] = useState<MasterSettingsBody>(() => ({
    name: initial.name,
    cityId: initial.cityId,
    about: initial.about,
    district: initial.district,
    address: initial.address,
    location: initial.location,
    kidsAllowed: initial.kidsAllowed,
    parking: initial.parking,
    sterileTools: initial.sterileTools,
    manualConfirmation: initial.manualConfirmation,
  }));
  const [locating, setLocating] = useState(false);
  const [locationFailed, setLocationFailed] = useState(false);
  const set = <K extends keyof MasterSettingsBody>(key: K, value: MasterSettingsBody[K]) =>
    setForm((old) => ({ ...old, [key]: value }));
  const save = useSaveMaster((body: MasterSettingsBody) => api.put<MyMaster>('/master', body));

  async function locate() {
    setLocating(true);
    const point = await askLocation();
    setLocating(false);
    setLocationFailed(!point);
    if (point) set('location', point);
  }
  return (
    <Screen
      title="О себе и адрес"
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title="Сохранить"
            disabled={!masterSettingsBody.safeParse(form).success}
            loading={save.isPending}
            onPress={() =>
              save.mutate(form, {
                onSuccess: () => {
                  if (me) setMe({ ...me, isMaster: true });
                  goBack();
                },
              })
            }
          />
        </>
      }
    >
      <Field label="Имя и фамилия" value={form.name} onChangeText={(v) => set('name', v)} maxLength={60} />
      <Field
        label="Район"
        value={form.district}
        onChangeText={(v) => set('district', v)}
        placeholder="Например, Центр"
        maxLength={80}
        hint="Район видят все."
      />
      <Field
        label="Точный адрес"
        value={form.address}
        onChangeText={(v) => set('address', v)}
        placeholder="Улица, дом, вход, этаж"
        maxLength={200}
        hint="Адрес увидит только клиентка, которая записалась."
      />
      <Box>
        <Text variant="strong">{form.location ? 'Место на карте отмечено' : 'Отметьте место на карте'}</Text>
        <Text variant="small">
          Нажмите, когда будете на рабочем месте. Так клиентки рядом увидят примерное расстояние до вас.
        </Text>
        {locationFailed ? (
          <Text role="alert" color="danger">
            Не получилось узнать место. Разрешите доступ к местоположению в настройках телефона.
          </Text>
        ) : null}
        <Button
          title={form.location ? 'Отметить заново' : 'Я сейчас на рабочем месте'}
          compact
          kind="secondary"
          loading={locating}
          onPress={() => void locate()}
        />
      </Box>
      <Field
        label="О себе"
        value={form.about}
        onChangeText={(v) => set('about', v)}
        multiline
        maxLength={1000}
        placeholder="Опыт, материалы, как проходит визит"
      />
      <Checkbox
        label="Можно с ребёнком"
        accessibilityLabel="Можно с ребёнком"
        value={form.kidsAllowed}
        onChange={(v) => set('kidsAllowed', v)}
      />
      <Checkbox
        label="Есть парковка"
        accessibilityLabel="Есть парковка"
        value={form.parking}
        onChange={(v) => set('parking', v)}
      />
      <Checkbox
        label="Стерильные инструменты"
        hint="Крафт-пакет вскрываете при клиентке"
        accessibilityLabel="Стерильные инструменты"
        value={form.sterileTools}
        onChange={(v) => set('sterileTools', v)}
      />
      <Checkbox
        label="Подтверждать записи вручную"
        hint={`На ответ есть ${confirmHours} ч. Потом заявка отменится сама.`}
        accessibilityLabel="Подтверждать записи вручную"
        value={form.manualConfirmation}
        onChange={(v) => set('manualConfirmation', v)}
      />
    </Screen>
  );
}
