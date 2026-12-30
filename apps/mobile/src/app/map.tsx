import { CATEGORY_CODES, CATEGORY_NAMES, type MasterCard } from '@beauty/contract';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMapMasters, useMaster } from '@/api/queries';
import { CityMapView } from '@/features/CityMapView';
import { FiltersSheet } from '@/features/Filters';
import { MasterListItem } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { useCity } from '@/lib/city';
import { useFilters } from '@/lib/filters';
import { cityMap } from '@/maps';
import { Chip } from '@/ui/controls';
import { Failure, Loading, Screen, Strip } from '@/ui/layout';
import { useColors } from '@/ui/theme';

const NOBODY: MasterCard[] = [];

export default function MapScreen() {
	const params = useLocalSearchParams<{ master?: string }>();
	const { t } = useI18n();
	const colors = useColors();
	const insets = useSafeAreaInsets();
	const { city } = useCity();
	const { category, set, query, activeCount } = useFilters();
	const [filtering, setFiltering] = useState(false);
	const masters = useMapMasters(query);
	const [selectedId, setSelectedId] = useState(params.master ?? null);
	const items = masters.data?.items ?? NOBODY;
	const outside = useMaster(params.master ?? '', params.master !== undefined);
	const selected =
		items.find((m) => m.id === selectedId) ??
		(outside.data && outside.data.id === selectedId ? outside.data : null);
	const map = useMemo(() => city && cityMap(city), [city]);
	const error = masters.error;
	const waiting = !masters.data || (params.master !== undefined && outside.isPending);

	return (
		<Screen fixed title={t('Карта')}>
			<View style={{ paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>
				<Strip gap={8}>
					<Chip
						title={t('Фильтры')}
						icon="filters"
						selected={activeCount > 0}
						onPress={() => setFiltering(true)}
					/>
					{[null, ...CATEGORY_CODES].map((c) => (
						<Chip
							key={c}
							title={t(c ? CATEGORY_NAMES[c] : 'Все')}
							selected={category === c}
							onPress={() => {
								set({ category: c });
								if (c && selected && !selected.categories.includes(c)) setSelectedId(null);
							}}
						/>
					))}
				</Strip>
			</View>
			{filtering ? <FiltersSheet onClose={() => setFiltering(false)} /> : null}
			{error ? (
				<View style={{ padding: 16 }}>
					<Failure error={error} onRetry={() => void masters.refetch()} />
				</View>
			) : !map || waiting ? (
				<Loading />
			) : (
				<CityMapView map={map} masters={items} selected={selected} onSelect={setSelectedId} />
			)}
			{selected && masters.data ? (
				<View
					style={{
						paddingHorizontal: 16,
						paddingBottom: insets.bottom,
						backgroundColor: colors.background,
					}}
				>
					<MasterListItem master={selected} today={masters.data.today} />
				</View>
			) : null}
		</Screen>
	);
}
