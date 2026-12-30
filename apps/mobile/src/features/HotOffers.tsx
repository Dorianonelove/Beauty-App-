import { CATEGORY_NAMES, type HotOffer } from '@beauty/contract';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { photoUrl } from '@/api/client';
import { CategoryArt } from '@/features/MasterViews';
import { capitalize, useI18n } from '@/i18n';
import { Icon } from '@/ui/Icon';
import { Sheet, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

interface Props {
	offers: readonly HotOffer[];
	today: string;
}

function useBooking() {
	const router = useRouter();
	return ({ master, service, slot }: HotOffer) =>
		router.push({
			pathname: '/book/[masterId]',
			params: { masterId: master.id, serviceId: service.id, startsAt: slot.startsAt },
		});
}

/** The soonest discounted time, with the rest one tap away. */
export function HotBanner({ offers, today }: Props) {
	const colors = useColors();
	const { t, tr, when, money } = useI18n();
	const book = useBooking();
	const [open, setOpen] = useState(false);
	const [offer, ...more] = offers;
	if (!offer) return null;
	const { service, slot } = offer;
	const time = capitalize(when(slot, today));
	const price = money(offer.priceMinor, service.currency);
	return (
		<View>
			<Pressable
				role="link"
				aria-label={`${t('Горящее окошко')}, ${time}, ${tr(service.title)}, ${offer.master.name}, ${price}`}
				onPress={() => book(offer)}
				style={[styles.banner, { backgroundColor: colors.pink }]}
			>
				<View style={[styles.percent, { backgroundColor: colors.deep }]}>
					<Text style={styles.percentText}>−{slot.discountPercent}%</Text>
				</View>
				<View style={styles.fill}>
					<Text variant="label" color="onPink">
						{t('Горящее окошко')}
					</Text>
					<Text variant="strong" color="onPink" style={{ fontSize: 17 }}>
						{time}
					</Text>
					<Text variant="small" color="onPink">
						{t(CATEGORY_NAMES[service.category])} ·{' '}
						<Text variant="strong" color="onPink">
							{price}
						</Text>{' '}
						<Text variant="small" color="onPink" style={styles.struck}>
							{money(service.priceMinor, service.currency)}
						</Text>
					</Text>
				</View>
				<View style={[styles.round, { backgroundColor: colors.onPink }]}>
					<Icon name="next" color="#ffffff" size={20} />
				</View>
			</Pressable>
			{more.length ? (
				<>
					<View style={[styles.stack, { backgroundColor: colors.pink }]} />
					<Pressable role="button" onPress={() => setOpen(true)} style={styles.more}>
						<Text variant="label" color="accent">
							{t('Ещё окошки: {0}', more.length)}
						</Text>
						<Icon name="next" color={colors.accent} size={16} />
					</Pressable>
				</>
			) : null}
			{open ? (
				<OffersSheet
					offers={offers}
					today={today}
					onClose={() => setOpen(false)}
					onPick={(picked) => {
						setOpen(false);
						book(picked);
					}}
				/>
			) : null}
		</View>
	);
}

interface SheetProps extends Props {
	onClose: () => void;
	onPick: (offer: HotOffer) => void;
}

function OffersSheet({ offers, today, onClose, onPick }: SheetProps) {
	const { t, day } = useI18n();
	const dates = [...new Set(offers.map((o) => o.slot.date))];
	return (
		<Sheet title={t('Горящие окошки')} onClose={onClose}>
			{dates.map((date) => (
				<View key={date} style={styles.group}>
					<Text variant="label" color="muted">
						{capitalize(day(date, today))}
					</Text>
					{offers
						.filter((o) => o.slot.date === date)
						.map((o) => (
							<OfferRow
								key={`${o.master.id}${o.slot.startsAt}`}
								offer={o}
								onPress={() => onPick(o)}
							/>
						))}
				</View>
			))}
		</Sheet>
	);
}

function OfferRow({ offer, onPress }: { offer: HotOffer; onPress: () => void }) {
	const colors = useColors();
	const { t, tr, money, decimal } = useI18n();
	const { master, service, slot } = offer;
	const price = money(offer.priceMinor, service.currency);
	return (
		<Pressable
			role="link"
			aria-label={`${slot.time}, ${tr(service.title)}, ${master.name}, ${price}`}
			onPress={onPress}
			style={[styles.row, { backgroundColor: colors.soft }]}
		>
			{master.cover ? (
				<Image source={photoUrl(master.cover.small)} alt="" contentFit="cover" style={styles.photo} />
			) : (
				<CategoryArt id={master.id} category={master.category} size={76} />
			)}
			<View style={styles.fill}>
				<Text variant="strong" style={{ fontSize: 17 }}>
					{slot.time}
				</Text>
				<Text variant="small">
					{tr(service.title)} · {master.name}
					{master.distanceKm === null ? '' : `, ${decimal(master.distanceKm)} ${t('км')}`}
				</Text>
				<Text variant="small">
					<Text variant="strong" color="accent">
						{price}
					</Text>{' '}
					<Text variant="small" style={styles.struck}>
						{money(service.priceMinor, service.currency)}
					</Text>
				</Text>
			</View>
			<Tag tone="pink" title={`−${slot.discountPercent}%`} />
		</Pressable>
	);
}

const styles = StyleSheet.create({
	banner: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22 },
	percent: { width: 72, height: 72, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
	percentText: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: '#ffffff' },
	fill: { flex: 1, gap: 2 },
	round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
	struck: { textDecorationLine: 'line-through' },
	stack: {
		height: 8,
		marginHorizontal: 12,
		borderBottomLeftRadius: 16,
		borderBottomRightRadius: 16,
		opacity: 0.55,
	},
	more: {
		alignSelf: 'center',
		minHeight: 44,
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
	},
	group: { gap: 10 },
	row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22 },
	photo: { width: 76, height: 76, borderRadius: 18 },
});
