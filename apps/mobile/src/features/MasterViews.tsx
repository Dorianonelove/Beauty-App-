import {
  CATEGORY_NAMES,
  type CategoryCode,
  type LanguageCode,
  type MasterCard,
  type MasterFeatures,
} from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { photoUrl } from '@/api/client';
import { languageOf, type Message, useI18n } from '@/i18n';
import { Flag } from '@/i18n/Flag';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

const TINTS = ['#f2b8c6', '#bcd6e0', '#e3c8ea', '#f6d5ae', '#c5dcc6'];
const tintOf = (id: string) => TINTS[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length]!;

export const FEATURES: Record<keyof MasterFeatures, Message> = {
  kidsAllowed: 'Можно с ребёнком',
  parking: 'Парковка',
  sterileTools: 'Стерильность',
};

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
  const { t, decimal } = useI18n();
  if (rating === null) return <Text variant="small">{t('Пока нет отзывов')}</Text>;
  return (
    <View style={styles.row}>
      <Icon name="star" size={16} color={colors.star} filled />
      <Text variant="strong">{decimal(rating)}</Text>
      {count === undefined ? null : <Text variant="small">({count})</Text>}
    </View>
  );
}

export function LanguageFlags({ codes, size = 22 }: { codes: readonly LanguageCode[]; size?: number }) {
  return (
    <View aria-label={codes.map((c) => languageOf(c).name).join(', ')} style={styles.flags}>
      {codes.map((c) => (
        <Flag key={c} code={c} size={size} />
      ))}
    </View>
  );
}

/** Street addresses stay in Latin letters, whatever the language around them. */
export function Place({ address, distanceKm }: { address: string; distanceKm: number | null }) {
  const { t, decimal } = useI18n();
  return (
    <Text variant="small">
      {/* The invisible marks keep the house number in place in right-to-left languages. */}
      {`\u2068${address}\u2069`}
      {distanceKm === null ? '' : `, ${decimal(distanceKm)} ${t('км')}`}
    </Text>
  );
}

export function MasterListItem({ master, today }: { master: MasterCard; today: string }) {
  const router = useRouter();
  const colors = useColors();
  const { t, tr, money, when } = useI18n();
  const { nextSlot: next, matchedService: matched, currency } = master;
  return (
    <Pressable
      role="link"
      aria-label={master.name}
      onPress={() => router.push({ pathname: '/master/[ref]', params: { ref: master.id } })}
      style={[styles.item, { borderColor: colors.line }]}
    >
      {master.cover ? (
        <Image
          source={photoUrl(master.cover.small)}
          alt=""
          contentFit="cover"
          style={{ width: 104, height: 124, borderRadius: 20 }}
        />
      ) : (
        <CategoryArt id={master.id} category={master.categories[0] ?? 'nails'} size={104} />
      )}
      <View style={styles.itemText}>
        <Text variant="strong">{master.name}</Text>
        <Rating rating={master.rating} count={master.reviewCount} />
        <Text variant="small">{master.categories.map((c) => t(CATEGORY_NAMES[c])).join(', ')}</Text>
        <Place address={master.address} distanceKm={master.distanceKm} />
        <LanguageFlags codes={master.languages} size={20} />
        {master.documentsVerified ? <Tag tone="ok" title={t('Документы проверены')} /> : null}
        <Text variant="strong">
          {matched
            ? `${tr(matched.title)}, ${money(matched.priceMinor, currency)}`
            : t('от {0}', money(master.priceFromMinor, currency))}
        </Text>
        {next ? (
          <Tag tone="ok" title={t('Свободно: {0}', when(next, today))} />
        ) : (
          <Tag title={t('Нет мест')} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  item: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
  itemText: { flex: 1, gap: 4 },
});
