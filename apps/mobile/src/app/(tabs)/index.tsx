import {
  CATALOG_SORTS,
  CATEGORY_CODES,
  CATEGORY_NAMES,
  type CatalogQuery,
  type CategoryCode,
} from '@beauty/contract';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCatalog, useConfig } from '@/api/queries';
import { MasterListItem } from '@/features/MasterViews';
import { plural } from '@/lib/format';
import { askLocation, type Point } from '@/lib/location';
import { Button, Chip } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Box, Failure, Loading } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

const FILTERS = {
  soon: 'Сегодня и завтра',
  near: 'До 1 км',
  cheap: 'До 2000',
  kidsAllowed: 'Можно с ребёнком',
  parking: 'Парковка',
  sterileTools: 'Стерильность',
} as const;
type Filter = keyof typeof FILTERS;
type Sort = (typeof CATALOG_SORTS)[number];
const SORT_NAMES: Record<Sort, string> = {
  rating: 'По рейтингу',
  distance: 'Ближе ко мне',
  price: 'Дешевле',
};

export default function CatalogScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const config = useConfig();
  const city = config.data?.cities[0];

  const [text, setText] = useState('');
  const search = useDeferredValue(text.trim());
  const [category, setCategory] = useState<CategoryCode | null>(null);
  const [filters, setFilters] = useState<ReadonlySet<Filter>>(new Set());
  const [sort, setSort] = useState<Sort>('rating');
  const [point, setPoint] = useState<Point | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);

  const query = useMemo<CatalogQuery | null>(() => {
    if (!city) return null;
    const on = (f: Filter) => (filters.has(f) ? ('true' as const) : undefined);
    return {
      cityId: city.id,
      sort,
      q: search || undefined,
      category: category ?? undefined,
      soon: on('soon'),
      kidsAllowed: on('kidsAllowed'),
      parking: on('parking'),
      sterileTools: on('sterileTools'),
      maxPriceMinor: filters.has('cheap') ? 200_000 : undefined,
      maxDistanceKm: filters.has('near') ? 1 : undefined,
      ...point,
    };
  }, [city, search, category, filters, sort, point]);

  const catalog = useCatalog(query);
  const pages = catalog.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);

  /** Runs the change only when the phone's location is known, asking for it the first time. */
  async function withLocation(change: () => void) {
    const known = point ?? (await askLocation());
    setLocationDenied(!known);
    if (!known) return;
    setPoint(known);
    change();
  }
  function toggle(filter: Filter) {
    const change = () =>
      setFilters((old) => {
        const next = new Set(old);
        if (!next.delete(filter)) next.add(filter);
        return next;
      });
    if (filter === 'near' && !filters.has('near')) void withLocation(change);
    else change();
  }
  function reset() {
    setText('');
    setCategory(null);
    setFilters(new Set());
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.top}>
        <Text variant="title">Belora</Text>
        <Text variant="strong" color="accent">
          {city?.name}
        </Text>
      </View>
      <View style={[styles.search, { backgroundColor: colors.soft }]}>
        <Icon name="search" color={colors.muted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Услуга или мастер"
          placeholderTextColor={colors.muted}
          aria-label="Поиск"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={80}
          style={[styles.searchInput, { color: colors.ink }]}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.line}
      >
        {CATEGORY_CODES.map((code) => {
          const on = category === code;
          return (
            <Pressable
              key={code}
              role="button"
              aria-selected={on}
              aria-label={CATEGORY_NAMES[code]}
              onPress={() => setCategory(on ? null : code)}
              style={styles.category}
            >
              <View style={[styles.categoryIcon, { backgroundColor: on ? colors.button : colors.soft }]}>
                <Icon name={code} size={30} color={on ? colors.onButton : colors.accent} />
              </View>
              <Text variant="label">{CATEGORY_NAMES[code]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.line}
      >
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Chip key={f} title={FILTERS[f]} selected={filters.has(f)} onPress={() => toggle(f)} />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.line}
      >
        {CATALOG_SORTS.map((s) => (
          <Chip
            key={s}
            title={SORT_NAMES[s]}
            selected={sort === s}
            onPress={() => (s === 'distance' ? void withLocation(() => setSort(s)) : setSort(s))}
          />
        ))}
      </ScrollView>
      {locationDenied ? (
        <Text variant="small" role="alert">
          Чтобы искать рядом, разрешите приложению доступ к местоположению в настройках телефона.
        </Text>
      ) : null}
      {pages[0] ? (
        <Text variant="heading">{plural(pages[0].total, 'мастер', 'мастера', 'мастеров')}</Text>
      ) : null}
    </View>
  );

  const failure = config.error ?? catalog.error;
  const empty = failure ? (
    <Failure error={failure} onRetry={() => void (config.error ? config.refetch() : catalog.refetch())} />
  ) : config.isSuccess && !city ? (
    <Box>
      <Text>Приложение скоро откроется в первом городе.</Text>
    </Box>
  ) : catalog.isSuccess ? (
    <Box>
      <Text variant="strong">Никого не нашли</Text>
      <Text variant="small">Уберите часть фильтров или поищите другую услугу.</Text>
      <Button title="Сбросить фильтры" compact kind="secondary" onPress={reset} />
    </Box>
  ) : (
    <Loading />
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(m) => m.id}
      renderItem={({ item }) => <MasterListItem master={item} today={pages[0]!.today} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={catalog.isFetchingNextPage ? <Loading /> : <></>}
      onEndReached={() => {
        if (catalog.hasNextPage && !catalog.isFetching) void catalog.fetchNextPage();
      }}
      refreshing={catalog.isRefetching && !catalog.isFetchingNextPage && !catalog.isPlaceholderData}
      onRefresh={() => void catalog.refetch()}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top }}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 16, paddingBottom: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, paddingHorizontal: 14 },
  searchInput: { flex: 1, minHeight: 52, fontFamily: fonts.regular, fontSize: 16 },
  bleed: { marginHorizontal: -16 },
  line: { gap: 10, paddingHorizontal: 16 },
  category: { alignItems: 'center', gap: 6, minWidth: 80 },
  categoryIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
