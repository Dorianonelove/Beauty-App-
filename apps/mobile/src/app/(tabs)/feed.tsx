import { WORK_TAGS } from '@beauty/contract';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConfig, useFeed } from '@/api/queries';
import { WorkPost } from '@/features/WorkViews';
import { Chip } from '@/ui/controls';
import { Box, Failure, Loading } from '@/ui/layout';
import { Text } from '@/ui/Text';

const TAGS = Object.values(WORK_TAGS).flat();

export default function FeedScreen() {
  const insets = useSafeAreaInsets();
  const config = useConfig();
  const cityId = config.data?.cities[0]?.id;
  const [tag, setTag] = useState<string>();
  const feed = useFeed(cityId, tag);
  const error = config.error ?? feed.error;

  const empty = error ? (
    <Failure error={error} onRetry={() => void (config.error ? config.refetch() : feed.refetch())} />
  ) : feed.isSuccess || (config.isSuccess && !cityId) ? (
    <Box>
      <Text>{tag ? 'С такой работой пока никого нет.' : 'Здесь появятся работы мастеров.'}</Text>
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
          <Text variant="title">Лента работ</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -16 }}
            contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}
          >
            <Chip title="Все" selected={!tag} onPress={() => setTag(undefined)} />
            {TAGS.map((t) => (
              <Chip
                key={t}
                title={t}
                selected={tag === t}
                onPress={() => setTag(tag === t ? undefined : t)}
              />
            ))}
          </ScrollView>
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
