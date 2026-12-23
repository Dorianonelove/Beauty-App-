import { CATEGORY_NAMES, type Photo as PhotoData, type Work } from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { photoUrl } from '@/api/client';
import { useToggleFavoriteWork, useToggleLike } from '@/api/queries';
import { useI18n } from '@/i18n';
import { useSavedNote } from '@/lib/saved-note';
import { useSession } from '@/lib/session';
import { Button } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';
import { Avatar, Rating } from './MasterViews';

interface PhotoProps {
  photo: PhotoData;
  label: string;
  size?: 'large' | 'small';
  /** A square of this side; without it the photo takes the full width in its own proportions. */
  side?: number | '100%';
}
export function Photo({ photo, label, size = 'large', side }: PhotoProps) {
  const colors = useColors();
  // Very tall photos are cropped, so one work never takes several screens of the feed.
  const aspectRatio = side ? 1 : Math.max(photo.width / photo.height, 0.75);
  return (
    <Image
      source={photoUrl(photo[size])}
      accessibilityLabel={label}
      alt={label}
      contentFit="cover"
      transition={150}
      style={{
        backgroundColor: colors.soft,
        width: side ?? '100%',
        aspectRatio,
        borderRadius: typeof side === 'number' ? side * 0.22 : 24,
      }}
    />
  );
}

/** What is in the picture, in the reader's language. */
export function useWorkTitle() {
  const { tr } = useI18n();
  return (work: Pick<Work, 'tags'>) => work.tags.map(tr).join(', ');
}

export function LikeButton({ work }: { work: Work }) {
  const router = useRouter();
  const colors = useColors();
  const { me } = useSession();
  const toggle = useToggleLike();
  // Shows the new state at once and falls back by itself if the request fails.
  const liked = toggle.isPending ? toggle.variables.on : work.liked;
  const likes = work.likes + Number(liked) - Number(work.liked);
  return (
    <Pressable
      role="button"
      aria-label={`♥ ${likes}`}
      aria-pressed={liked}
      accessibilityState={{ selected: liked }}
      onPress={() => (me ? toggle.mutate({ id: work.id, on: !liked }) : router.push('/login'))}
      style={styles.like}
    >
      <Icon name="heart" color={liked ? colors.star : colors.accent} filled={liked} />
      <Text variant="strong">{likes}</Text>
    </Pressable>
  );
}

export function useSaveWork(work: Pick<Work, 'id' | 'saved'>) {
  const router = useRouter();
  const { me } = useSession();
  const note = useSavedNote();
  const toggle = useToggleFavoriteWork();
  const saved = toggle.isPending ? toggle.variables.on : work.saved;
  return {
    saved,
    onPress: () => {
      if (!me) return router.push('/login');
      toggle.mutate({ id: work.id, on: !saved }, { onSuccess: () => note(!saved) });
    },
  };
}

/** Books the service category shown in the picture. */
export function useBookWork() {
  const router = useRouter();
  return (work: Work) =>
    router.push({
      pathname: '/book/[masterId]',
      params: { masterId: work.master.id, category: work.category },
    });
}

interface PostProps {
  work: Work;
  showMaster: boolean;
  /** On the page of the work itself the picture leads nowhere. */
  linked?: boolean;
}
export function WorkPost({ work, showMaster, linked = true }: PostProps) {
  const router = useRouter();
  const colors = useColors();
  const { t } = useI18n();
  const book = useBookWork();
  const save = useSaveWork(work);
  const title = useWorkTitle()(work);
  const { master } = work;
  return (
    <View style={[styles.post, { borderColor: colors.line }]}>
      {showMaster ? (
        <Pressable
          role="link"
          style={styles.row}
          onPress={() => router.push({ pathname: '/master/[ref]', params: { ref: master.id } })}
        >
          <Avatar id={master.id} name={master.name} size={44} />
          <View style={styles.fill}>
            <Text variant="strong">{master.name}</Text>
            <Text variant="small">{t(CATEGORY_NAMES[work.category])}</Text>
          </View>
          <Rating rating={master.rating} />
        </Pressable>
      ) : null}
      <Pressable
        role="link"
        disabled={!linked}
        onPress={() => router.push({ pathname: '/work/[id]', params: { id: work.id } })}
      >
        <Photo photo={work.photo} label={`${title}, ${master.name}`} />
      </Pressable>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Text variant="strong">{title}</Text>
          {work.caption ? <Text>{work.caption}</Text> : null}
        </View>
        <LikeButton work={work} />
      </View>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Button title={t('Записаться')} compact onPress={() => book(work)} />
        </View>
        <View style={styles.fill}>
          <Button
            title={t('Избранное')}
            icon="bookmark"
            pressed={save.saved}
            compact
            kind="secondary"
            onPress={save.onPress}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  post: { gap: 10, paddingBottom: 20, marginBottom: 20, borderBottomWidth: 1 },
  like: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, minWidth: 44 },
});
