import type { Work } from '@beauty/contract';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFavorites, useFavoriteWorks } from '@/api/queries';
import { MasterListItem } from '@/features/MasterViews';
import { Photo, useBookWork, useSaveWork, useWorkTitle } from '@/features/WorkViews';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, IconButton, Segments } from '@/ui/controls';
import { Box, Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function FavoritesScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { me } = useSession();
  const works = useFavoriteWorks();
  const masters = useFavorites();
  const [tab, setTab] = useState<'works' | 'masters'>('works');
  const current = tab === 'works' ? works : masters;
  const titled = (title: string, count = 0) => (count ? `${title} · ${count}` : title);
  const isEmpty = !me || current.data?.items.length === 0;
  return (
    <Screen title={t('Избранное')}>
      <Segments
        value={tab}
        onChange={setTab}
        options={[
          { value: 'works', title: titled(t('Работы'), works.data?.items.length) },
          { value: 'masters', title: titled(t('Мастера'), masters.data?.items.length) },
        ]}
      />
      {current.error ? <Failure error={current.error} onRetry={() => void current.refetch()} /> : null}
      {isEmpty ? (
        <Box>
          <Text variant="small">{t('Нажмите на закладку, чтобы сохранить работу или мастера здесь.')}</Text>
          <Button
            title={t(tab === 'works' ? 'Лента' : 'Найти мастера')}
            compact
            onPress={() => router.navigate(tab === 'works' ? '/feed' : '/')}
          />
        </Box>
      ) : !current.data && !current.error ? (
        <Loading />
      ) : tab === 'works' ? (
        <View style={styles.grid}>
          {works.data?.items.map((w) => (
            <SavedWork key={w.id} work={w} />
          ))}
        </View>
      ) : (
        <View>
          {masters.data?.items.map((m) => (
            <MasterListItem key={m.id} master={m} today={masters.data.today} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function SavedWork({ work }: { work: Work }) {
  const router = useRouter();
  const { t } = useI18n();
  const title = useWorkTitle()(work);
  const book = useBookWork();
  const save = useSaveWork(work);
  return (
    <View style={styles.cell}>
      <Pressable role="link" onPress={() => router.push({ pathname: '/work/[id]', params: { id: work.id } })}>
        <Photo photo={work.photo} size="small" side="100%" label={title} />
      </Pressable>
      <View style={styles.mark}>
        <IconButton
          icon="bookmark"
          label={t('Избранное')}
          active={save.saved}
          floating
          onPress={save.onPress}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="strong">{title}</Text>
        <Text variant="small">{work.master.name}</Text>
      </View>
      <Button title={t('Записаться')} compact onPress={() => book(work)} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 20 },
  cell: { width: '48%', flexGrow: 1, maxWidth: '49%', gap: 7 },
  mark: { position: 'absolute', top: 8, end: 8 },
});
