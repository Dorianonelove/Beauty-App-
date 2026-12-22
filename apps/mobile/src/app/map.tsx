import { CATEGORY_CODES, CATEGORY_NAMES, type MasterCard } from '@beauty/contract';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useConfig, useMapMasters, useMaster } from '@/api/queries';
import { CityMapView } from '@/features/CityMapView';
import { FilterChips } from '@/features/FilterChips';
import { MasterListItem } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { useFilters } from '@/lib/filters';
import { cityMap } from '@/maps';
import { Chip } from '@/ui/controls';
import { Failure, Loading, Screen, Strip } from '@/ui/layout';

const NOBODY: MasterCard[] = [];

/** The same masters and filters as in the search, on the map of the city. */
export default function MapScreen() {
  const params = useLocalSearchParams<{ master?: string }>();
  const { t } = useI18n();
  const config = useConfig();
  const { category, set, query } = useFilters();
  const masters = useMapMasters(query);
  const [selectedId, setSelectedId] = useState(params.master ?? null);
  const items = masters.data?.items ?? NOBODY;
  // A master opened from their own page may not fit the filters, so it is asked for separately.
  const outside = useMaster(params.master ?? '', params.master !== undefined);
  const selected =
    items.find((m) => m.id === selectedId) ??
    (outside.data && outside.data.id === selectedId ? outside.data : null);
  const map = cityMap(config.data?.cities[0]?.name);
  const error = config.error ?? masters.error;
  const waiting = !masters.data || (params.master !== undefined && outside.isPending);

  return (
    <Screen fixed title={t('Карта')}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>
        <Strip gap={8}>
          <FilterChips onlyActive />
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
      {error ? (
        <View style={{ padding: 16 }}>
          <Failure error={error} onRetry={() => void (config.error ? config.refetch() : masters.refetch())} />
        </View>
      ) : !map || waiting ? (
        <Loading />
      ) : (
        <CityMapView map={map} masters={items} selected={selected} onSelect={setSelectedId} />
      )}
      {selected && masters.data ? (
        <View style={{ paddingHorizontal: 16 }}>
          <MasterListItem master={selected} today={masters.data.today} />
        </View>
      ) : null}
    </Screen>
  );
}
