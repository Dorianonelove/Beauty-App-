import { CATALOG_SORTS, CATEGORY_CODES, CATEGORY_NAMES, type HotOffer } from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { photoUrl } from '@/api/client';
import { useCatalog, useConfig, useHotOffers } from '@/api/queries';
import { FilterChips } from '@/features/FilterChips';
import { CategoryArt, MasterListItem } from '@/features/MasterViews';
import { capitalize, type Message, useI18n } from '@/i18n';
import { type Sort, useFilters } from '@/lib/filters';
import { useSession } from '@/lib/session';
import { cityMap } from '@/maps';
import { Button, Chip } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Box, Failure, Loading, Sheet, Strip, Tag } from '@/ui/layout';
import { Logo } from '@/ui/Logo';
import { Text, useTextStart } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

const SORT_NAMES: Record<Sort, Message> = {
  rating: 'По рейтингу',
  distance: 'Ближе ко мне',
  price: 'Дешевле',
};

export default function CatalogScreen() {
  const colors = useColors();
  const start = useTextStart();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const { name } = useSession();
  const config = useConfig();
  const city = config.data?.cities[0];
  const filters = useFilters();
  const catalog = useCatalog(filters.query);
  const hot = useHotOffers(city?.id, filters.category, filters.point);
  const [choosingCity, setChoosingCity] = useState(false);
  const pages = catalog.data?.pages ?? [];

  const header = (
    <View style={styles.header}>
      <View style={styles.top}>
        <Logo size={40} />
        <Text variant="title" style={{ fontSize: 21 }}>
          Belora
        </Text>
        <View style={{ flex: 1 }} />
        {city ? (
          <Pressable
            role="button"
            aria-label={`${t('Ваш город')}: ${city.name}`}
            onPress={() => setChoosingCity(true)}
            style={styles.city}
          >
            <Icon name="pin" color={colors.accent} size={20} />
            <Text variant="strong" color="accent">
              {city.name}
            </Text>
            <Icon name="down" color={colors.accent} size={18} />
          </Pressable>
        ) : null}
      </View>
      {name ? (
        <Text variant="heading" numberOfLines={1}>
          {t('Здравствуйте, {0}!', `\u2068${name}\u2069`)}
        </Text>
      ) : null}
      <View style={[styles.search, { backgroundColor: colors.soft }]}>
        <Icon name="search" color={colors.muted} />
        <TextInput
          value={filters.text}
          onChangeText={(text) => filters.set({ text })}
          placeholder={t('Поиск')}
          placeholderTextColor={colors.muted}
          aria-label={t('Поиск')}
          returnKeyType="search"
          autoCorrect={false}
          maxLength={80}
          style={[styles.searchInput, start, { color: colors.ink }]}
        />
      </View>
      <Strip>
        {CATEGORY_CODES.map((code) => {
          const on = filters.category === code;
          return (
            <Pressable
              key={code}
              role="button"
              aria-pressed={on}
              accessibilityState={{ selected: on }}
              aria-label={t(CATEGORY_NAMES[code])}
              onPress={() => filters.set({ category: on ? null : code })}
              style={styles.category}
            >
              <View style={[styles.categoryIcon, { backgroundColor: on ? colors.button : colors.soft }]}>
                <Icon name={code} size={30} color={on ? colors.onButton : colors.accent} />
              </View>
              <Text variant="label" style={{ textAlign: 'center' }}>
                {t(CATEGORY_NAMES[code])}
              </Text>
            </Pressable>
          );
        })}
      </Strip>
      {hot.data?.items.length ? (
        <View style={{ gap: 12 }}>
          <View>
            <Text variant="heading">{t('Горящие окошки')}</Text>
            <Text variant="small">{t('Кто-то отменил запись, поэтому минус 20%')}</Text>
          </View>
          <Strip>
            {hot.data.items.map((offer) => (
              <HotCard
                key={`${offer.master.id}${offer.slot.startsAt}`}
                offer={offer}
                today={hot.data.today}
              />
            ))}
          </Strip>
        </View>
      ) : null}
      <Strip>
        <FilterChips />
      </Strip>
      {filters.locationDenied ? (
        <Text variant="small" role="alert">
          {t('Разрешите доступ к местоположению в настройках телефона.')}
        </Text>
      ) : null}
      <View style={styles.top}>
        <Text variant="heading" style={{ flex: 1 }}>
          {pages[0] ? t('Мастера: {0}', pages[0].total) : ''}
        </Text>
        {cityMap(city?.name) ? (
          <Chip title={t('Карта')} icon="map" selected={false} onPress={() => router.push('/map')} />
        ) : null}
      </View>
      <Strip>
        {CATALOG_SORTS.map((s) => (
          <Chip
            key={s}
            title={t(SORT_NAMES[s])}
            selected={filters.sort === s}
            onPress={() => filters.setSort(s)}
          />
        ))}
      </Strip>
    </View>
  );

  const failure = config.error ?? catalog.error;
  const empty = failure ? (
    <Failure error={failure} onRetry={() => void (config.error ? config.refetch() : catalog.refetch())} />
  ) : catalog.isSuccess || (config.isSuccess && !city) ? (
    <Box>
      <Text variant="strong">{t('Никого не нашли')}</Text>
      <Text variant="small">{t('Уберите часть фильтров или поищите другую услугу.')}</Text>
      <Button title={t('Сбросить фильтры')} compact kind="secondary" onPress={filters.reset} />
    </Box>
  ) : (
    <Loading />
  );

  return (
    <>
      <FlatList
        data={pages.flatMap((p) => p.items)}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MasterListItem master={item} today={pages[0]!.today} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={catalog.isFetchingNextPage ? <Loading /> : <></>}
        onEndReached={() => {
          if (catalog.hasNextPage && !catalog.isFetching) void catalog.fetchNextPage();
        }}
        refreshing={catalog.isRefetching && !catalog.isFetchingNextPage && !catalog.isPlaceholderData}
        onRefresh={() => void Promise.all([catalog.refetch(), hot.refetch()])}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top }}
      />
      {choosingCity ? <CitySheet onClose={() => setChoosingCity(false)} /> : null}
    </>
  );
}

function HotCard({ offer, today }: { offer: HotOffer; today: string }) {
  const router = useRouter();
  const colors = useColors();
  const { t, tr, when, money, decimal } = useI18n();
  const { master, slot, service } = offer;
  const time = capitalize(when(slot, today));
  const price = money(offer.priceMinor, service.currency);
  return (
    <Pressable
      role="link"
      aria-label={`${time}, ${tr(service.title)}, ${master.name}, ${price}`}
      onPress={() =>
        router.push({
          pathname: '/book/[masterId]',
          params: { masterId: master.id, serviceId: service.id, startsAt: slot.startsAt },
        })
      }
      style={[styles.hot, { backgroundColor: colors.deep }]}
    >
      {master.cover ? (
        <Image source={photoUrl(master.cover.small)} alt="" contentFit="cover" style={{ height: 112 }} />
      ) : (
        <View style={{ height: 112, alignItems: 'center', justifyContent: 'center' }}>
          <CategoryArt id={master.id} category={master.category} size={80} />
        </View>
      )}
      <View style={styles.hotText}>
        <Text variant="strong" style={{ color: '#ffd3dd' }}>
          {time}
        </Text>
        <Text variant="strong" color="onButton">
          {tr(service.title)}
        </Text>
        <Text variant="small" color="onButton">
          {master.name}
          {master.distanceKm === null ? '' : `, ${decimal(master.distanceKm)} ${t('км')}`}
        </Text>
        <View style={styles.price}>
          <Text variant="strong" color="onButton" style={{ fontSize: 19, lineHeight: 26 }}>
            {price}
          </Text>
          <Text
            variant="small"
            color="onButton"
            style={{ textDecorationLine: 'line-through', opacity: 0.85 }}
          >
            {money(service.priceMinor, service.currency)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function CitySheet({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const { t } = useI18n();
  const config = useConfig().data;
  return (
    <Sheet title={t('Ваш город')} onClose={onClose}>
      {config?.cities.map((c) => (
        <View key={c.id} style={styles.cityRow}>
          <Text variant="strong" style={{ flex: 1 }}>
            {c.name}
          </Text>
          <Icon name="check" color={colors.accent} />
        </View>
      ))}
      {config?.upcomingCities.map((name) => (
        <View key={name} style={styles.cityRow}>
          <Text variant="strong" style={{ flex: 1 }}>
            {name}
          </Text>
          <Tag title={t('Скоро')} />
        </View>
      ))}
      <Text variant="small">{t('Начнём с одного города, остальные добавятся позже.')}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { gap: 18, paddingBottom: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  cityRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, paddingHorizontal: 14 },
  searchInput: { flex: 1, minHeight: 52, fontFamily: fonts.regular, fontSize: 16 },
  category: { alignItems: 'center', gap: 7, minWidth: 84 },
  categoryIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hot: { width: 262, borderRadius: 24, overflow: 'hidden' },
  hotText: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, gap: 3 },
  price: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
});
