import { CATEGORY_NAMES, type CategoryCode, type MasterCard } from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { photoUrl } from '@/api/client';
import { dayLabel, decimal, money } from '@/lib/format';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

const TINTS = ['#f2b8c6', '#bcd6e0', '#e3c8ea', '#f6d5ae', '#c5dcc6'];
const tintOf = (id: string) => TINTS[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length]!;

/** Stands in when a master has no photos to show. */
export function CategoryArt({ id, category, size }: { id: string; category: CategoryCode; size: number }) {
  return (
    <View
      style={[
        styles.art,
        { width: size, height: size, borderRadius: size * 0.22, backgroundColor: tintOf(id) },
      ]}
    >
      <Icon name={category} color="#4e1b39" size={size * 0.45} />
    </View>
  );
}

export function Avatar({ id, name, size = 48 }: { id: string; name: string; size?: number }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join('');
  return (
    <View
      aria-hidden
      style={[styles.art, { width: size, height: size, borderRadius: size / 2, backgroundColor: tintOf(id) }]}
    >
      <Text
        allowFontScaling={false}
        style={{ fontFamily: fonts.heavy, fontSize: size * 0.36, color: '#4e1b39' }}
      >
        {initials}
      </Text>
    </View>
  );
}

export function Rating({ rating, count }: { rating: number | null; count?: number }) {
  const colors = useColors();
  if (rating === null) return <Text variant="small">Пока нет отзывов</Text>;
  return (
    <View style={styles.row}>
      <Icon name="star" size={16} color={colors.star} filled />
      <Text variant="strong">{decimal(rating)}</Text>
      {count === undefined ? null : <Text variant="small">({count})</Text>}
    </View>
  );
}

export const placeOf = (m: { district: string; distanceKm: number | null }) =>
  m.distanceKm === null ? m.district : `${m.district}, ${decimal(m.distanceKm)} км`;

export function MasterListItem({ master, today }: { master: MasterCard; today: string }) {
  const router = useRouter();
  const colors = useColors();
  const next = master.nextSlot;
  return (
    <Pressable
      role="link"
      onPress={() => router.push({ pathname: '/master/[ref]', params: { ref: master.id } })}
      style={[styles.item, { borderColor: colors.line }]}
    >
      {master.cover ? (
        <Image
          source={photoUrl(master.cover.small)}
          alt=""
          contentFit="cover"
          style={{ width: 96, height: 96, borderRadius: 21 }}
        />
      ) : (
        <CategoryArt id={master.id} category={master.categories[0] ?? 'nails'} size={96} />
      )}
      <View style={styles.itemText}>
        <Text variant="strong">{master.name}</Text>
        <Rating rating={master.rating} count={master.reviewCount} />
        <Text variant="small">
          {master.categories.map((c) => CATEGORY_NAMES[c]).join(', ')} · {placeOf(master)}
        </Text>
        <Text variant="strong">от {money(master.priceFromMinor, master.currency)}</Text>
        {next ? (
          <Tag tone="ok" title={`Свободно ${dayLabel(next.date, today)} в ${next.time}`} />
        ) : (
          <Tag title="Свободных мест пока нет" />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  item: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
  itemText: { flex: 1, gap: 4 },
});
