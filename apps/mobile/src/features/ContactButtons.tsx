import { useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button } from '@/ui/controls';

export const call = (phone: string) => void Linking.openURL(`tel:${phone}`).catch(() => undefined);

export function ContactButtons({ masterId, phone }: { masterId: string; phone: string | null }) {
	const router = useRouter();
	const { me } = useSession();
	const { t } = useI18n();
	return (
		<View style={styles.row}>
			{phone ? (
				<View style={styles.fill}>
					<Button
						title={t('Позвонить')}
						icon="phone"
						kind="secondary"
						compact
						onPress={() => call(phone)}
					/>
				</View>
			) : null}
			<View style={styles.fill}>
				<Button
					title={t('Написать')}
					icon="talk"
					kind="secondary"
					compact
					onPress={() =>
						me
							? router.push({
									pathname: '/chats/[side]/[id]',
									params: { side: 'client', id: masterId },
								})
							: router.push('/login')
					}
				/>
			</View>
		</View>
	);
}
const styles = StyleSheet.create({
	row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
	// A translation too long for half the row takes a line of its own, so the heights stay equal.
	fill: { flexGrow: 1 },
});
