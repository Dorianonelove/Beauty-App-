import type { Photo as PhotoData, Work } from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { photoUrl } from '@/api/client';
import { useToggleLike } from '@/api/queries';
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
  side?: number;
}
export function Photo({ photo, label, size = 'large', side }: PhotoProps) {
  const colors = useColors();
  // Very tall photos are cropped, so one work never takes several screens of the feed.
  const aspectRatio = Math.max(photo.width / photo.height, 0.75);
  return (
    <Image
      source={photoUrl(photo[size])}
      accessibilityLabel={label}
      alt={label}
      contentFit="cover"
      transition={150}
      style={[
        { backgroundColor: colors.soft },
        side
          ? { width: side, height: side, borderRadius: side * 0.22 }
          : { width: '100%', aspectRatio, borderRadius: 24 },
      ]}
    />
  );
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
      aria-label={`Нравится, ${likes}`}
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

export function WorkPost({ work, showMaster }: { work: Work; showMaster: boolean }) {
  const router = useRouter();
  const colors = useColors();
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
            <Text variant="small">{master.district}</Text>
          </View>
          <Rating rating={master.rating} />
        </Pressable>
      ) : null}
      <Photo photo={work.photo} label={`${work.tags.join(', ')}, работа мастера ${master.name}`} />
      <View style={styles.row}>
        <View style={styles.fill}>
          <Text variant="strong">{work.tags.join(', ')}</Text>
          {work.caption ? <Text>{work.caption}</Text> : null}
        </View>
        <LikeButton work={work} />
      </View>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Button
            title="Записаться"
            compact
            onPress={() => router.push({ pathname: '/book/[masterId]', params: { masterId: master.id } })}
          />
        </View>
        <View style={styles.fill}>
          <Button
            title="Хочу так же"
            compact
            kind="secondary"
            onPress={() => router.push({ pathname: '/similar/[id]', params: { id: work.id } })}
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
