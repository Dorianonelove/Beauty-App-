import type { MasterProfile } from '@beauty/contract';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFavorites, useMaster, useMasterWorks, useReviews, useToggleFavorite } from '@/api/queries';
import { Avatar, placeOf, Rating } from '@/features/MasterViews';
import { WorkPost } from '@/features/WorkViews';
import { capitalize, dayLabel, decimal, duration, fullDate, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Button, Chip, IconButton } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Box, Failure, Loading, Screen, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export default function MasterScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const router = useRouter();
  const master = useMaster(ref);
  const [tab, setTab] = useState<'services' | 'works' | 'reviews'>('services');

  if (!master.data) {
    return (
      <Screen title="Мастер">
        {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const m = master.data;
  const next = m.nextSlot;
  const book = (serviceId?: string) =>
    router.push({
      pathname: '/book/[masterId]',
      params: { masterId: m.id, ...(serviceId ? { serviceId } : {}) },
    });

  return (
    <Screen
      title="Мастер"
      refreshing={master.isRefetching}
      onRefresh={() => void master.refetch()}
      footer={
        <>
          <Text>
            <Text variant="small">Ближайшее время: </Text>
            <Text variant="strong">
              {next ? `${dayLabel(next.date, m.today)} в ${next.time}` : 'нет мест'}
            </Text>
          </Text>
          <Button title="Записаться" onPress={() => book()} />
        </>
      }
    >
      <View style={styles.head}>
        <Avatar id={m.id} name={m.name} size={72} />
        <View style={styles.fill}>
          <Text variant="heading">{m.name}</Text>
          <Text variant="small">{placeOf(m)}</Text>
          <Rating rating={m.rating} count={m.reviewCount} />
        </View>
        <FavoriteButton id={m.id} />
      </View>
      <View style={styles.tags}>
        {m.kidsAllowed ? <Tag title="Можно с ребёнком" /> : null}
        {m.parking ? <Tag title="Есть парковка" /> : null}
        {m.sterileTools ? <Tag title="Стерильные инструменты" /> : null}
      </View>
      {m.about ? <Text>{m.about}</Text> : null}
      <View style={styles.tags}>
        <Chip title="Услуги" selected={tab === 'services'} onPress={() => setTab('services')} />
        <Chip title="Работы" selected={tab === 'works'} onPress={() => setTab('works')} />
        <Chip title="Отзывы" selected={tab === 'reviews'} onPress={() => setTab('reviews')} />
      </View>
      {tab === 'services' ? <Services master={m} onBook={book} /> : null}
      {tab === 'works' ? <Works masterId={m.id} /> : null}
      {tab === 'reviews' ? <Reviews master={m} /> : null}
    </Screen>
  );
}

function FavoriteButton({ id }: { id: string }) {
  const router = useRouter();
  const { me } = useSession();
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const saved = favorites.data?.items.some((m) => m.id === id) ?? false;
  // Shows the new state at once and falls back by itself if the request fails.
  const on = toggle.isPending ? toggle.variables.on : saved;
  return (
    <IconButton
      icon="heart"
      label={on ? 'Убрать из избранного' : 'В избранное'}
      active={on}
      onPress={() => (me ? toggle.mutate({ id, on: !on }) : router.push('/login'))}
    />
  );
}

function Services({ master, onBook }: { master: MasterProfile; onBook: (serviceId: string) => void }) {
  const colors = useColors();
  return (
    <View>
      {master.services.map((s) => (
        <Pressable
          key={s.id}
          role="button"
          onPress={() => onBook(s.id)}
          style={[styles.service, { borderColor: colors.line }]}
        >
          <View style={styles.fill}>
            <Text variant="strong">{s.title}</Text>
            <Text variant="small">{duration(s.durationMin)}</Text>
          </View>
          <Text variant="strong">{money(s.priceMinor, s.currency)}</Text>
          <Icon name="next" color={colors.accent} size={20} />
        </Pressable>
      ))}
    </View>
  );
}

function Works({ masterId }: { masterId: string }) {
  const works = useMasterWorks(masterId);
  if (works.error) return <Failure error={works.error} onRetry={() => void works.refetch()} />;
  if (!works.data) return <Loading />;
  if (works.data.items.length === 0) return <Text>Фото работ пока нет.</Text>;
  return (
    <View>
      {works.data.items.map((w) => (
        <WorkPost key={w.id} work={w} showMaster={false} />
      ))}
    </View>
  );
}

function Reviews({ master }: { master: MasterProfile }) {
  const reviews = useReviews(master.id);
  if (reviews.error) return <Failure error={reviews.error} onRetry={() => void reviews.refetch()} />;
  if (!reviews.data) return <Loading />;
  const items = reviews.data.pages.flatMap((p) => p.items);
  return (
    <View style={{ gap: 18 }}>
      {master.scores ? (
        <Box>
          <Score title="Качество" value={master.scores.quality} />
          <Score title="Чистота" value={master.scores.cleanliness} />
          <Score title="Пунктуальность" value={master.scores.punctuality} />
        </Box>
      ) : (
        <Text>Отзывов пока нет.</Text>
      )}
      {items.map((r) => (
        <View key={r.id} style={{ gap: 4 }}>
          <View style={styles.reviewHead}>
            <Text variant="strong" style={styles.fill}>
              {r.authorName}
            </Text>
            <Rating rating={(r.quality + r.cleanliness + r.punctuality) / 3} />
          </View>
          <Text variant="small">{capitalize(fullDate(r.date))}</Text>
          {r.text ? <Text>{r.text}</Text> : null}
          {r.reply ? (
            <Box>
              <Text variant="label">Ответ мастера</Text>
              <Text>{r.reply}</Text>
            </Box>
          ) : null}
        </View>
      ))}
      {reviews.hasNextPage ? (
        <Button
          title="Показать ещё"
          kind="secondary"
          loading={reviews.isFetchingNextPage}
          onPress={() => void reviews.fetchNextPage()}
        />
      ) : null}
      <Text variant="small">Отзыв можно оставить только после визита через приложение.</Text>
    </View>
  );
}

function Score({ title, value }: { title: string; value: number }) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.reviewHead}>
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
  head: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { height: 7, borderRadius: 4 },
});
