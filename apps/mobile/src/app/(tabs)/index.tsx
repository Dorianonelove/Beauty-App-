import { CATALOG_SORTS, CATEGORY_NAMES, type CategoryCode } from '@beauty/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCatalog, useHotOffers } from '@/api/queries';
import { FiltersSheet, ServicesSheet } from '@/features/Filters';
import { HotBanner } from '@/features/HotOffers';
import { MasterListItem } from '@/features/MasterViews';
import { capitalize, type Message, useI18n } from '@/i18n';
import { cityLabel, useCity } from '@/lib/city';
import { type Sort, useFilters } from '@/lib/filters';
import { Badge, Button, Chip } from '@/ui/controls';
import { Icon, type IconName } from '@/ui/Icon';
import { Box, Chips, Failure, Loading, Sheet } from '@/ui/layout';
import { Logo } from '@/ui/Logo';
import { Text, useTextStart } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

const SORT_NAMES: Record<Sort, Message> = {
	rating: 'По рейтингу',
	distance: 'Ближе ко мне',
	price: 'Дешевле',
};

/** Categories with their own tile on the home screen; the rest are in the list of all services. */
const TILES: readonly CategoryCode[] = ['nails', 'lashes', 'brows', 'pmu'];

type OpenSheet = 'filters' | 'services' | 'sort' | null;

export default function CatalogScreen() {
	const colors = useColors();
	const start = useTextStart();
	const insets = useSafeAreaInsets();
	const router = useRouter();
	const { t, day, language } = useI18n();
	const { city } = useCity();
	const filters = useFilters();
	const catalog = useCatalog(filters.query);
	const hot = useHotOffers(city?.id, filters.category, filters.titles, filters.point);
	const [sheet, setSheet] = useState<OpenSheet>(null);
	const close = () => setSheet(null);
	const pages = catalog.data?.pages ?? [];
	const today = pages[0]?.today;
	const { category, titles, date } = filters;
	const otherCategory = category !== null && !TILES.includes(category) ? category : null;

	const header = (
		<View style={styles.header}>
			<View style={styles.row}>
				<Logo size={40} />
				<Text variant="title" style={{ fontSize: 21 }}>
					Belora
				</Text>
				<View style={{ flex: 1 }} />
				{city ? (
					<Pressable
						role="button"
						aria-label={`${t('Ваш город')}: ${cityLabel(city, language.code)}`}
						onPress={() => router.push('/city')}
						style={styles.city}
					>
						<Icon name="pin" color={colors.accent} size={20} />
						<Text variant="strong" color="accent">
							{cityLabel(city, language.code)}
						</Text>
						<Icon name="down" color={colors.accent} size={18} />
					</Pressable>
				) : null}
			</View>
			<View style={[styles.search, { backgroundColor: colors.soft }]}>
				<Icon name="search" color={colors.muted} />
				<TextInput
					value={filters.text}
					onChangeText={(text) => filters.set({ text })}
					placeholder={t('Услуга или имя мастера')}
					placeholderTextColor={colors.muted}
					aria-label={t('Услуга или имя мастера')}
					returnKeyType="search"
					autoCorrect={false}
					maxLength={80}
					style={[styles.searchInput, start, { color: colors.ink }]}
				/>
				<Pressable
					role="button"
					aria-label={t('Фильтры')}
					onPress={() => setSheet('filters')}
					style={[styles.filterButton, { backgroundColor: colors.button }]}
				>
					<Icon name="filters" color={colors.onButton} size={20} />
					{filters.activeCount ? (
						<View style={styles.filterBadge}>
							<Badge count={filters.activeCount} inverted />
						</View>
					) : null}
				</Pressable>
			</View>
			<View style={styles.tiles}>
				{TILES.map((code) => (
					<Tile
						key={code}
						icon={code}
						title={t(CATEGORY_NAMES[code])}
						selected={category === code}
						onPress={() => filters.set({ category: category === code ? null : code })}
					/>
				))}
				<Tile
					icon="grid"
					title={t('Все')}
					selected={otherCategory !== null || titles.length > 0}
					onPress={() => setSheet('services')}
				/>
			</View>
			{hot.data ? <HotBanner offers={hot.data.items} today={hot.data.today} /> : null}
			{filters.locationDenied ? (
				<Text variant="small" role="alert">
					{t('Разрешите доступ к местоположению в настройках телефона.')}
				</Text>
			) : null}
			<View style={styles.row}>
				<Text variant="heading" style={{ flex: 1 }}>
					{pages[0] ? t('Мастера: {0}', pages[0].total) : ''}
				</Text>
				<Pressable role="button" onPress={() => setSheet('sort')} style={styles.city}>
					<Text variant="label" color="accent">
						{t(SORT_NAMES[filters.sort])}
					</Text>
					<Icon name="down" color={colors.accent} size={16} />
				</Pressable>
			</View>
			{(date && today) || otherCategory || titles.length ? (
				<Chips>
					{date && today ? (
						<Chip
							title={capitalize(day(date, today))}
							trailing="close"
							selected
							onPress={() => filters.set({ date: null })}
						/>
					) : null}
					{otherCategory ? (
						<Chip
							title={t(CATEGORY_NAMES[otherCategory])}
							trailing="close"
							selected
							onPress={() => filters.set({ category: null })}
						/>
					) : null}
					{titles.length ? (
						<Chip
							title={t('Услуги: {0}', titles.length)}
							trailing="close"
							selected
							onPress={() => filters.set({ titles: [] })}
						/>
					) : null}
				</Chips>
			) : null}
		</View>
	);

	const failure = catalog.error;
	const empty = failure ? (
		<Failure error={failure} onRetry={() => void catalog.refetch()} />
	) : catalog.isSuccess ? (
		<Box>
			<Text variant="strong">{t('Мастера не найдены')}</Text>
			<Text variant="small">{t('Измените фильтры или выберите другую услугу.')}</Text>
			<Button title={t('Сбросить фильтры')} compact kind="secondary" onPress={filters.reset} />
		</Box>
	) : (
		<Loading />
	);

	return (
		<View style={{ flex: 1 }}>
			<FlatList
				data={pages.flatMap((p) => p.items)}
				keyExtractor={(m) => m.id}
				renderItem={({ item }) => <MasterListItem master={item} today={pages[0]!.today} />}
				ListHeaderComponent={header}
				ListEmptyComponent={<View style={styles.empty}>{empty}</View>}
				ListFooterComponent={catalog.isFetchingNextPage ? <Loading /> : <></>}
				onEndReached={() => {
					if (catalog.hasNextPage && !catalog.isFetching) void catalog.fetchNextPage();
				}}
				refreshing={catalog.isRefetching && !catalog.isFetchingNextPage && !catalog.isPlaceholderData}
				onRefresh={() => void Promise.all([catalog.refetch(), hot.refetch()])}
				keyboardShouldPersistTaps="handled"
				// The extra room at the bottom keeps the last master clear of the map button.
				contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top, paddingBottom: 80 }}
			/>
			<View style={styles.mapHolder} pointerEvents="box-none">
				<Pressable
					role="button"
					onPress={() => router.push('/map')}
					style={[styles.map, { backgroundColor: colors.ink }]}
				>
					<Icon name="map" color={colors.background} size={18} />
					<Text variant="label" style={{ color: colors.background, fontSize: 15 }}>
						{t('Карта')}
					</Text>
				</Pressable>
			</View>
			{sheet === 'filters' ? <FiltersSheet onClose={close} /> : null}
			{sheet === 'services' ? <ServicesSheet onClose={close} /> : null}
			{sheet === 'sort' ? (
				<Sheet title={t('Сортировка')} onClose={close}>
					{CATALOG_SORTS.map((s) => (
						<Chip
							key={s}
							title={t(SORT_NAMES[s])}
							selected={filters.sort === s}
							onPress={() => {
								filters.setSort(s);
								close();
							}}
						/>
					))}
				</Sheet>
			) : null}
		</View>
	);
}

interface TileProps {
	icon: IconName;
	title: string;
	selected: boolean;
	onPress: () => void;
}

function Tile({ icon, title, selected, onPress }: TileProps) {
	const colors = useColors();
	return (
		<Pressable
			role="button"
			aria-pressed={selected}
			accessibilityState={{ selected }}
			aria-label={title}
			onPress={onPress}
			style={styles.tile}
		>
			<View style={[styles.tileIcon, { backgroundColor: selected ? colors.button : colors.soft }]}>
				<Icon name={icon} size={28} color={selected ? colors.onButton : colors.accent} />
			</View>
			<Text variant="label" numberOfLines={2} style={{ textAlign: 'center', fontSize: 12 }}>
				{title}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	header: { gap: 16, paddingBottom: 4 },
	empty: { paddingTop: 14 },
	row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
	city: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
	search: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		borderRadius: 18,
		paddingStart: 16,
		paddingEnd: 4,
		minHeight: 52,
	},
	searchInput: { flex: 1, minWidth: 0, minHeight: 52, fontFamily: fonts.regular, fontSize: 16 },
	filterButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
	filterBadge: { position: 'absolute', top: -4, end: -4 },
	tiles: { flexDirection: 'row', gap: 4 },
	tile: { flex: 1, alignItems: 'center', gap: 8 },
	tileIcon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
	mapHolder: { position: 'absolute', start: 0, end: 0, bottom: 16, alignItems: 'center' },
	map: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		minHeight: 46,
		paddingHorizontal: 22,
		borderRadius: 23,
	},
});
