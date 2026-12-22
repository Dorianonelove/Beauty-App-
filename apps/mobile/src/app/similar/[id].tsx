import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSimilarWorks } from '@/api/queries';
import { Rating } from '@/features/MasterViews';
import { Photo } from '@/features/WorkViews';
import { money } from '@/lib/format';
import { Button } from '@/ui/controls';
import { Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function SimilarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const similar = useSimilarWorks(id);
  const items = similar.data?.items;
  const original = items?.[0];
  return (
    <Screen title="Хочу так же">
      {similar.error ? <Failure error={similar.error} onRetry={() => void similar.refetch()} /> : null}
      {similar.isPending ? <Loading /> : null}
      {original && items ? (
        <>
          <Text>
            {original.tags.join(', ')}. Первым стоит автор этой работы
            {items.length > 1
              ? ', ниже те, кто делает похожее.'
              : '. Других мастеров с похожими работами пока нет.'}
          </Text>
          {items.map(({ id: workId, photo, tags, master }) => (
            <View key={workId} style={styles.row}>
              <Pressable
                role="link"
                aria-label={master.name}
                onPress={() => router.push({ pathname: '/master/[ref]', params: { ref: master.id } })}
              >
                <Photo photo={photo} size="small" side={96} label={tags.join(', ')} />
              </Pressable>
              <View style={styles.info}>
                <Text variant="strong">{master.name}</Text>
                <Rating rating={master.rating} />
                <Text variant="small">
                  {tags.join(', ')}
                  {master.priceFromMinor === null
                    ? ''
                    : `, от ${money(master.priceFromMinor, master.currency)}`}
                </Text>
                <Button
                  title="Записаться"
                  compact
                  onPress={() =>
                    router.push({ pathname: '/book/[masterId]', params: { masterId: master.id } })
                  }
                />
              </View>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14 },
  info: { flex: 1, gap: 4 },
});
