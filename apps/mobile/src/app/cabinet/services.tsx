import {
  CATEGORY_CODES,
  CATEGORY_NAMES,
  type CategoryCode,
  type MyMaster,
  type Service,
  needsDocuments,
  SERVICE_TITLES,
  serviceBody,
} from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useConfig, useMyMaster, useSaveMaster } from '@/api/queries';
import { currencySymbol, useI18n } from '@/i18n';
import { Button, Chip, Field, LinkButton } from '@/ui/controls';
import { ActionError, Box, Chips, Failure, Loading, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function ServicesScreen() {
  const master = useMyMaster();
  const { t, tr, money, duration } = useI18n();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const services = master.data?.services;
  return (
    <Screen
      title={t('Услуги и цены')}
      footer={services ? <Button title={t('Добавить услугу')} onPress={() => setEditing('new')} /> : null}
    >
      {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : null}
      {!services && !master.error ? <Loading /> : null}
      {services?.length === 0 ? (
        <Text>{t('Добавьте хотя бы одну услугу с точной ценой и временем.')}</Text>
      ) : null}
      {services?.map((s) => (
        <Box key={s.id}>
          <View style={styles.row}>
            <Text variant="strong" style={{ flex: 1 }}>
              {tr(s.title)}
            </Text>
            <Text variant="strong">{money(s.priceMinor, s.currency)}</Text>
          </View>
          <Text variant="small">
            {t(CATEGORY_NAMES[s.category])}, {duration(s.durationMin)}
          </Text>
          <LinkButton title={t('Изменить')} onPress={() => setEditing(s)} />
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
  const { t, tr, duration } = useI18n();
  const currency = useConfig().data?.cities[0]?.currency ?? 'EUR';
  const [category, setCategory] = useState(service?.category ?? suggested);
  const [title, setTitle] = useState(service?.title ?? '');
  const ready: readonly string[] = category ? SERVICE_TITLES[category] : [];
  const [own, setOwn] = useState(service !== null && !ready.includes(service.title));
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
    <Sheet title={t(service ? 'Изменить' : 'Добавить услугу')} onClose={onClose}>
      <Text variant="label">{t('Категория')}</Text>
      <Chips>
        {CATEGORY_CODES.map((c) => (
          <Chip
            key={c}
            title={t(CATEGORY_NAMES[c])}
            selected={c === category}
            onPress={() => {
              setCategory(c);
              if (!own && c !== category) setTitle('');
            }}
          />
        ))}
      </Chips>
      {category && needsDocuments(category) ? (
        <Box tone="pink">
          <Text color="onPink">
            {t('Для инъекций и лазера нужны документы. Пока их не проверят, клиентки не увидят ваш профиль.')}
          </Text>
        </Box>
      ) : null}
      {category ? (
        <>
          <Text variant="label">{t('Услуга')}</Text>
          <Chips>
            {ready.map((name) => (
              <Chip
                key={name}
                title={tr(name)}
                selected={!own && name === title}
                onPress={() => {
                  setOwn(false);
                  setTitle(name);
                }}
              />
            ))}
            <Chip
              title={t('Своё название')}
              selected={own}
              onPress={() => {
                if (!own) setTitle('');
                setOwn(true);
              }}
            />
          </Chips>
        </>
      ) : null}
      {own ? (
        <Field
          label={t('Своё название')}
          value={title}
          onChangeText={setTitle}
          maxLength={80}
          hint={t('Готовые названия переводятся сами, своё останется как есть.')}
        />
      ) : null}
      <Field
        label={`${t('Цена')}, ${currencySymbol(currency)}`}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        maxLength={10}
        {...(service ? { hint: t('Уже сделанные записи останутся по старой цене.') } : {})}
      />
      <Text variant="label">{t('Сколько длится')}</Text>
      <Chips>
        {durations.map((d) => (
          <Chip key={d} title={duration(d)} selected={d === durationMin} onPress={() => setDuration(d)} />
        ))}
      </Chips>
      <ActionError error={save.error ?? remove.error} />
      <Button
        title={t('Сохранить')}
        disabled={!body.success}
        loading={save.isPending}
        onPress={() => body.success && save.mutate(body.data, { onSuccess: onClose })}
      />
      {service ? (
        <LinkButton
          title={t('Удалить')}
          danger
          onPress={() => remove.mutate(undefined, { onSuccess: onClose })}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
});
