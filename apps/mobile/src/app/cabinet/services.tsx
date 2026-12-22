import {
  CATEGORY_CODES,
  CATEGORY_NAMES,
  type CategoryCode,
  type MyMaster,
  type Service,
  serviceBody,
} from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useConfig, useMyMaster, useSaveMaster } from '@/api/queries';
import { duration, money } from '@/lib/format';
import { Button, Chip, Field, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function ServicesScreen() {
  const master = useMyMaster();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const services = master.data?.services;
  return (
    <Screen
      title="Услуги и цены"
      footer={services ? <Button title="Добавить услугу" onPress={() => setEditing('new')} /> : null}
    >
      {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : null}
      {!services && !master.error ? <Loading /> : null}
      {services?.length === 0 ? <Text>Добавьте хотя бы одну услугу с точной ценой и временем.</Text> : null}
      {services?.map((s) => (
        <Box key={s.id}>
          <View style={styles.row}>
            <Text variant="strong" style={{ flex: 1 }}>
              {s.title}
            </Text>
            <Text variant="strong">{money(s.priceMinor, s.currency)}</Text>
          </View>
          <Text variant="small">
            {CATEGORY_NAMES[s.category]}, {duration(s.durationMin)}
          </Text>
          <LinkButton title="Изменить" onPress={() => setEditing(s)} />
        </Box>
      ))}
      {editing ? (
        <ServiceSheet
          service={editing === 'new' ? null : editing}
          category={services?.at(-1)?.category ?? null}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Screen>
  );
}

const DURATIONS = [30, 45, 60, 75, 90, 105, 120, 150, 180, 240];

interface SheetProps {
  service: Service | null;
  /** Preselected for a new service. */
  category: CategoryCode | null;
  onClose: () => void;
}
function ServiceSheet({ service, category: suggested, onClose }: SheetProps) {
  const currency = useConfig().data?.cities[0]?.currency ?? 'RUB';
  const [category, setCategory] = useState(service?.category ?? suggested);
  const [title, setTitle] = useState(service?.title ?? '');
  const [price, setPrice] = useState(service ? String(service.priceMinor / 100) : '');
  const [durationMin, setDuration] = useState(service?.durationMin ?? 60);
  const save = useSaveMaster((body: object) =>
    service
      ? api.put<MyMaster>(`/master/services/${service.id}`, body)
      : api.post<MyMaster>('/master/services', body),
  );
  const remove = useSaveMaster(() => api.delete<MyMaster>(`/master/services/${service!.id}`));
  const body = serviceBody.safeParse({
    category,
    title,
    priceMinor: Math.round(Number(price.replace(',', '.').replace(/\s/g, '')) * 100),
    durationMin,
  });
  const durations = [...new Set([...DURATIONS, durationMin])].sort((a, b) => a - b);
  return (
    <Sheet title={service ? 'Изменить услугу' : 'Новая услуга'} visible onClose={onClose}>
      <Text variant="label">Категория</Text>
      <View style={styles.chips}>
        {CATEGORY_CODES.map((c) => (
          <Chip key={c} title={CATEGORY_NAMES[c]} selected={c === category} onPress={() => setCategory(c)} />
        ))}
      </View>
      <Field
        label="Название"
        value={title}
        onChangeText={setTitle}
        placeholder="Например, маникюр с гель-лаком"
        maxLength={80}
      />
      <Field
        label={`Цена, ${money(0, currency).slice(2)}`}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        maxLength={10}
        hint="Уже сделанные записи останутся по старой цене."
      />
      <Text variant="label">Сколько длится</Text>
      <View style={styles.chips}>
        {durations.map((d) => (
          <Chip key={d} title={duration(d)} selected={d === durationMin} onPress={() => setDuration(d)} />
        ))}
      </View>
      <ActionError error={save.error ?? remove.error} />
      <Button
        title="Сохранить"
        disabled={!body.success}
        loading={save.isPending}
        onPress={() => body.success && save.mutate(body.data, { onSuccess: onClose })}
      />
      {service ? (
        <LinkButton
          title="Удалить услугу"
          danger
          onPress={() => remove.mutate(undefined, { onSuccess: onClose })}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
