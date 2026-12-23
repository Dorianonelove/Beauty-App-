import { CATEGORY_NAMES, type ComplaintBody, DOCUMENT_KINDS, type MasterProfile } from '@beauty/contract';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFavorites, useMaster, useMasterWorks, useReviews, useToggleFavorite } from '@/api/queries';
import { ComplaintSheet } from '@/features/ComplaintSheet';
import { ContactButtons } from '@/features/ContactButtons';
import { DOCUMENT_NAMES } from '@/features/DocumentsBox';
import { Avatar, CategoryArt, FEATURES, LanguageFlags, Place, Rating } from '@/features/MasterViews';
import { ServiceList } from '@/features/ServicePicker';
import { Photo, WorkPost } from '@/features/WorkViews';
import { capitalize, useI18n } from '@/i18n';
import { useFilters } from '@/lib/filters';
import { useSavedNote } from '@/lib/saved-note';
import { useSession } from '@/lib/session';
import { Button, Chip, IconButton, LinkButton, Segments } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Box, Chips, Failure, Loading, Screen, Tag, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

type Complaint = Pick<ComplaintBody, 'target' | 'targetId'>;

export default function MasterScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const router = useRouter();
  const colors = useColors();
  const { t, when } = useI18n();
  const { category } = useFilters();
  const master = useMaster(ref);
  const [tab, setTab] = useState<'services' | 'works' | 'reviews'>('services');
  const [complaint, setComplaint] = useState<Complaint | null>(null);

  if (!master.data) {
    return (
      <Screen title={t('Мастер')}>
        {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const m = master.data;
  const book = (serviceId?: string) =>
    router.push({
      pathname: '/book/[masterId]',
      params: { masterId: m.id, ...(serviceId ? { serviceId } : category ? { category } : {}) },
    });

  return (
    <Screen
      cover={<Cover master={m} />}
      refreshing={master.isRefetching}
      onRefresh={() => void master.refetch()}
      footer={
        <View style={styles.row}>
          <View style={styles.fill}>
            <Text variant="small">{t('Ближайшее время')}</Text>
            <Text variant="strong">{m.nextSlot ? capitalize(when(m.nextSlot, m.today)) : t('Нет мест')}</Text>
          </View>
          <View style={styles.fill}>
            <Button title={t('Записаться')} onPress={() => book()} />
          </View>
        </View>
      }
    >
      <View style={styles.row}>
        <Avatar id={m.id} name={m.name} size={64} />
        <View style={styles.fill}>
          <Text variant="title" style={{ fontSize: 21, lineHeight: 27 }}>
            {m.name}
          </Text>
          <Text variant="small">{m.categories.map((c) => t(CATEGORY_NAMES[c])).join(', ')}</Text>
          <Rating rating={m.rating} count={m.reviewCount} />
        </View>
      </View>
      <View style={styles.row}>
        <Icon name="talk" color={colors.accent} />
        <View style={[styles.fill, { gap: 4 }]}>
          <Text variant="small">{t('Языки мастера')}</Text>
          <LanguageFlags codes={m.languages} size={28} />
        </View>
      </View>
      <View style={styles.row}>
        <Icon name="pin" color={colors.accent} />
        <View style={styles.fill}>
          <Place address={m.address} distanceKm={m.distanceKm} />
          {m.phone ? <Text>{`\u2068${m.phone}\u2069`}</Text> : null}
        </View>
        {m.location ? (
          <Chip
            title={t('Карта')}
            icon="map"
            selected={false}
            onPress={() => router.push({ pathname: '/map', params: { master: m.id } })}
          />
        ) : null}
      </View>
      <ContactButtons masterId={m.id} phone={m.phone} />
      {m.documentsVerified ? (
        <View style={[styles.row, styles.verified, { backgroundColor: colors.okSoft }]}>
          <Icon name="document" color={colors.ok} size={28} />
          <View style={styles.fill}>
            <Text variant="strong" color="ok">
              {t('Документы проверены')}
            </Text>
            {DOCUMENT_KINDS.map((kind) => (
              <Text key={kind} variant="small" color="ok">
                {t(DOCUMENT_NAMES[kind])}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      <Chips>
        <Tag tone="ok" title={t('Цена не меняется')} />
        {(Object.keys(FEATURES) as (keyof typeof FEATURES)[])
          .filter((k) => m[k])
          .map((k) => (
            <Tag key={k} title={t(FEATURES[k])} />
          ))}
      </Chips>
      {m.about ? <Text>{m.about}</Text> : null}
      <Segments
        value={tab}
        onChange={setTab}
        options={[
          { value: 'services', title: t('Услуги') },
          { value: 'works', title: t('Стена') },
          { value: 'reviews', title: t('Отзывы') },
        ]}
      />
      {tab === 'services' ? (
        <>
          <ServiceList services={m.services} onPress={book} />
          <Text variant="small">
            {t('Цена окончательная. Любую доплату мастер сначала согласует с вами.')}
          </Text>
        </>
      ) : null}
      {tab === 'works' ? <Works masterId={m.id} /> : null}
      {tab === 'reviews' ? <Reviews master={m} onComplain={setComplaint} /> : null}
      <LinkButton
        title={t('Пожаловаться')}
        onPress={() => setComplaint({ target: 'master', targetId: m.id })}
      />
      {complaint ? <ComplaintSheet {...complaint} onClose={() => setComplaint(null)} /> : null}
    </Screen>
  );
}

function Cover({ master: m }: { master: MasterProfile }) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const goBack = useGoBack();
  const { t } = useI18n();
  return (
    <View style={{ height: 250, overflow: 'hidden', backgroundColor: colors.soft }}>
      {m.cover ? (
        <Photo photo={m.cover} label={m.name} side="100%" />
      ) : (
        <View style={{ alignItems: 'center', paddingTop: 70 }}>
          <CategoryArt id={m.id} category={m.categories[0] ?? 'nails'} size={140} />
        </View>
      )}
      <View style={[styles.coverButtons, { top: insets.top + 10 }]}>
        <IconButton icon="back" label={t('Назад')} floating onPress={goBack} />
        <FavoriteButton id={m.id} />
      </View>
    </View>
  );
}

function FavoriteButton({ id }: { id: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const { me } = useSession();
  const note = useSavedNote();
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const saved = favorites.data?.items.some((m) => m.id === id) ?? false;
  // Shows the new state at once and falls back by itself if the request fails.
  const on = toggle.isPending ? toggle.variables.on : saved;
  return (
    <IconButton
      icon="bookmark"
      label={t('Избранное')}
      active={on}
      floating
      onPress={() =>
        me ? toggle.mutate({ id, on: !on }, { onSuccess: () => note(!on) }) : router.push('/login')
      }
    />
  );
}

function Works({ masterId }: { masterId: string }) {
  const { t } = useI18n();
  const works = useMasterWorks(masterId);
  if (works.error) return <Failure error={works.error} onRetry={() => void works.refetch()} />;
  if (!works.data) return <Loading />;
  if (works.data.items.length === 0) return <Text>{t('Фото работ пока нет.')}</Text>;
  return (
    <View>
      {works.data.items.map((w) => (
        <WorkPost key={w.id} work={w} showMaster={false} />
      ))}
    </View>
  );
}

function Reviews(props: { master: MasterProfile; onComplain: (complaint: Complaint) => void }) {
  const { master, onComplain } = props;
  const { t, fullDate } = useI18n();
  const reviews = useReviews(master.id);
  if (reviews.error) return <Failure error={reviews.error} onRetry={() => void reviews.refetch()} />;
  if (!reviews.data) return <Loading />;
  const items = reviews.data.pages.flatMap((p) => p.items);
  return (
    <View style={{ gap: 18 }}>
      {master.scores ? (
        <Box>
          <Score title={t('Качество')} value={master.scores.quality} />
          <Score title={t('Чистота')} value={master.scores.cleanliness} />
          <Score title={t('Пунктуальность')} value={master.scores.punctuality} />
        </Box>
      ) : (
        <Text>{t('Пока нет отзывов')}</Text>
      )}
      {items.map((r) => (
        <View key={r.id} style={{ gap: 4 }}>
          <View style={styles.row}>
            <Text variant="strong" style={styles.fill}>
              {r.authorName || t('Аккаунт удалён')}
            </Text>
            <Rating rating={(r.quality + r.cleanliness + r.punctuality) / 3} />
          </View>
          <Text variant="small">{fullDate(r.date)}</Text>
          <Text>{r.text || t('Без комментария')}</Text>
          <Tag tone="ok" title={t('Визит подтверждён')} />
          {r.reply ? (
            <Box>
              <Text variant="label">{t('Ответ мастера')}</Text>
              <Text>{r.reply}</Text>
            </Box>
          ) : null}
          <LinkButton
            title={t('Пожаловаться')}
            onPress={() => onComplain({ target: 'review', targetId: r.id })}
          />
        </View>
      ))}
      {reviews.hasNextPage ? (
        <Button
          title={t('Показать ещё')}
          kind="secondary"
          loading={reviews.isFetchingNextPage}
          onPress={() => void reviews.fetchNextPage()}
        />
      ) : null}
      <Text variant="small">{t('Отзыв можно оставить только после визита.')}</Text>
    </View>
  );
}

function Score({ title, value }: { title: string; value: number }) {
  const colors = useColors();
  const { decimal } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Text style={styles.fill}>{title}</Text>
        <Text variant="strong">{decimal(value)}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: colors.line }]}>
        <View style={[styles.bar, { backgroundColor: colors.star, width: `${value * 20}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  verified: { borderRadius: 20, padding: 14 },
  coverButtons: {
    position: 'absolute',
    start: 12,
    end: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bar: { height: 7, borderRadius: 4 },
});
