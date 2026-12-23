import { CATEGORY_CODES, CATEGORY_NAMES, type CategoryCode } from '@beauty/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConfig, useFeed } from '@/api/queries';
import { WorkPost } from '@/features/WorkViews';
import { useI18n } from '@/i18n';
import { Chip, IconButton } from '@/ui/controls';
import { Box, Chips, Failure, Loading } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** The rest open with a button, so that photos are not pushed off the first screen. */
const MAIN: readonly CategoryCode[] = ['nails', 'lashes', 'brows', 'hair', 'makeup', 'skin'];

export default function FeedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const config = useConfig();
  const cityId = config.data?.cities[0]?.id;
  const [category, setCategory] = useState<CategoryCode | null>(null);
  const [showAll, setShowAll] = useState(false);
  const feed = useFeed(cityId, category);
  const error = config.error ?? feed.error;
  const others = CATEGORY_CODES.filter((c) => !MAIN.includes(c) && (showAll || c === category));

  const empty = error ? (
    <Failure error={error} onRetry={() => void (config.error ? config.refetch() : feed.refetch())} />
  ) : feed.isSuccess || (config.isSuccess && !cityId) ? (
    <Box>
      <Text>{t('Фото работ пока нет.')}</Text>
    </Box>
  ) : (
    <Loading />
  );
  return (
    <FlatList
      data={feed.data?.pages.flatMap((p) => p.items) ?? []}
      keyExtractor={(w) => w.id}
      renderItem={({ item }) => <WorkPost work={item} showMaster />}
      ListHeaderComponent={
        <View style={{ gap: 16, paddingBottom: 20 }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <Text variant="title">{t('Лента работ')}</Text>
              <Text variant="small">{t('Свежие работы мастеров вашего города')}</Text>
            </View>
            <IconButton
              icon="bookmark"
              color="accent"
              label={t('Избранное')}
              onPress={() => router.push('/favorites')}
            />
          </View>
          <Chips>
            <Chip title={t('Все')} selected={!category} onPress={() => setCategory(null)} />
            {[...MAIN, ...others].map((c) => (
              <Chip
                key={c}
                title={t(CATEGORY_NAMES[c])}
                selected={category === c}
                onPress={() => setCategory(c)}
              />
            ))}
            <Chip
              title={t('Все категории')}
              trailing={showAll ? 'up' : 'down'}
              selected={false}
              onPress={() => setShowAll(!showAll)}
            />
          </Chips>
        </View>
      }
      ListEmptyComponent={empty}
      ListFooterComponent={feed.isFetchingNextPage ? <Loading /> : <></>}
      onEndReached={() => {
        if (feed.hasNextPage && !feed.isFetching) void feed.fetchNextPage();
      }}
      refreshing={feed.isRefetching && !feed.isFetchingNextPage && !feed.isPlaceholderData}
      onRefresh={() => void feed.refetch()}
      contentContainerStyle={{ padding: 16, paddingTop: 16 + insets.top }}
    />
  );
}
