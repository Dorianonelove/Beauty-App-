import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSimilarWorks } from '@/api/queries';
import { ComplaintSheet } from '@/features/ComplaintSheet';
import { Rating } from '@/features/MasterViews';
import { Photo, useBookWork, useWorkTitle, WorkPost } from '@/features/WorkViews';
import { useI18n } from '@/i18n';
import { Button, LinkButton } from '@/ui/controls';
import { Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** One work and, below it, masters nearby who do the same. */
export default function WorkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, money } = useI18n();
  const similar = useSimilarWorks(id);
  const titleOf = useWorkTitle();
  const book = useBookWork();
  const [complaining, setComplaining] = useState(false);
  const [work, ...others] = similar.data?.items ?? [];
  if (!work) {
    return (
      <Screen title={t('Работы')}>
        {similar.error ? (
          <Failure error={similar.error} onRetry={() => void similar.refetch()} />
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }
  return (
    <Screen title={titleOf(work)}>
      <WorkPost work={work} showMaster linked={false} />
      {others.length ? <Text variant="heading">{t('Похожие работы мастеров рядом')}</Text> : null}
      {others.map((w) => (
        <View key={w.id} style={styles.row}>
          <Pressable
            role="link"
            onPress={() => router.push({ pathname: '/work/[id]', params: { id: w.id } })}
          >
            <Photo photo={w.photo} size="small" side={92} label={`${titleOf(w)}, ${w.master.name}`} />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="strong">{w.master.name}</Text>
            <Rating rating={w.master.rating} />
            <Text variant="small">
              {titleOf(w)}
              {w.master.priceFromMinor === null
                ? ''
                : `, ${t('от {0}', money(w.master.priceFromMinor, w.master.currency))}`}
            </Text>
          </View>
          <Button title={t('Записаться')} compact onPress={() => book(w)} />
        </View>
      ))}
      <LinkButton title={t('Пожаловаться')} onPress={() => setComplaining(true)} />
      {complaining ? (
        <ComplaintSheet target="work" targetId={work.id} onClose={() => setComplaining(false)} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12 } });
