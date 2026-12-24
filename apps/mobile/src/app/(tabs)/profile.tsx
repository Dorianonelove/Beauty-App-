import { useMutation } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { accountDeletionUrl } from '@/api/client';
import { useChats, useFavorites, useFavoriteWorks, usePendingRequests, useUnread } from '@/api/queries';
import { Rating } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, LinkButton, MenuRow } from '@/ui/controls';
import { ActionError, Box, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { type Look, LOOKS, paletteOf, useTheme } from '@/ui/theme';

export default function ProfileScreen() {
	const router = useRouter();
	const { t, language } = useI18n();
	const { look } = useTheme();
	const { me, name, signOut, refresh } = useSession();
	const saved = (useFavorites().data?.items.length ?? 0) + (useFavoriteWorks().data?.items.length ?? 0);
	const unread = useUnread('client');
	const isMaster = me?.isMaster === true;
	const waiting = (usePendingRequests(isMaster).data?.items.length ?? 0) + useUnread('master');
	// A master's clients write in the cabinet; this row is only for masters she has written to herself.
	const wrote = (useChats('client').data?.items.length ?? 0) > 0;
	const [sheet, setSheet] = useState<'look' | 'delete' | null>(null);
	const userId = me?.id;
	useFocusEffect(
		useCallback(() => {
			if (userId) void refresh();
		}, [userId, refresh]),
	);
	// The account may have been deleted in the browser; coming back must sign the person out.
	useEffect(() => {
		if (!userId) return;
		const subscription = AppState.addEventListener('change', (state) => {
			if (state === 'active') void refresh();
		});
		return () => subscription.remove();
	}, [userId, refresh]);

	return (
		<Screen>
			<View>
				<Text variant="title">{name ?? t('Профиль')}</Text>
				{me ? <Text variant="small">{`\u2068${me.phone}\u2069`}</Text> : null}
			</View>
			{me ? (
				me.reliability === null ? null : (
					<Box>
						<View style={styles.row}>
							<Text variant="strong" style={{ flex: 1 }}>
								{t('Ваша надёжность')}
							</Text>
							<Rating rating={me.reliability} />
						</View>
						<Text variant="small">{t('Видят только мастера')}</Text>
					</Box>
				)
			) : (
				<Box>
					<Text>{t('Войдите, чтобы записываться и сохранять мастеров.')}</Text>
					<Button title={t('Войти')} compact onPress={() => router.push('/login')} />
				</Box>
			)}
			{isMaster ? (
				<Button
					title={t('Кабинет мастера')}
					icon="store"
					badge={waiting}
					onPress={() => router.push('/cabinet')}
				/>
			) : null}
			<View>
				<MenuRow
					icon="bookmark"
					title={t('Избранное')}
					{...(saved ? { value: String(saved) } : {})}
					onPress={() => router.push('/favorites')}
				/>
				{me && (!isMaster || wrote) ? (
					<MenuRow
						icon="talk"
						title={t(isMaster ? 'Переписка с мастерами' : 'Сообщения')}
						badge={unread}
						onPress={() => router.push({ pathname: '/chats/[side]', params: { side: 'client' } })}
					/>
				) : null}
				{me?.isMaster ? null : (
					<MenuRow
						icon="store"
						title={t('Стать мастером')}
						onPress={() => router.push('/cabinet')}
					/>
				)}
				<MenuRow title={t('Язык')} value={language.name} onPress={() => router.push('/language')} />
				<MenuRow title={t('Оформление')} value={t(LOOKS[look])} onPress={() => setSheet('look')} />
				<MenuRow title={t('Имя или ник')} value={name ?? ''} onPress={() => router.push('/name')} />
				<MenuRow title={t('Правила и согласие')} onPress={() => router.push('/legal')} />
			</View>
			{me ? (
				<View>
					<LinkButton title={t('Выйти')} onPress={() => void signOut()} />
					<LinkButton title={t('Удалить аккаунт')} danger onPress={() => setSheet('delete')} />
				</View>
			) : null}
			{sheet === 'look' ? <LookSheet onClose={() => setSheet(null)} /> : null}
			{sheet === 'delete' && me ? (
				<DeleteSheet phone={me.phone} onClose={() => setSheet(null)} />
			) : null}
		</Screen>
	);
}

function LookSheet({ onClose }: { onClose: () => void }) {
	const { t } = useI18n();
	const { look, setLook, colors } = useTheme();
	return (
		<Sheet title={t('Оформление')} onClose={onClose}>
			<View style={styles.looks}>
				{(Object.keys(LOOKS) as Look[]).map((option) => (
					<Pressable
						key={option}
						role="radio"
						aria-checked={option === look}
						aria-label={t(LOOKS[option])}
						onPress={() => setLook(option)}
						style={[
							styles.look,
							{ borderColor: option === look ? colors.accent : 'transparent' },
						]}
					>
						<Swatch look={option} />
						<Text variant="label" style={{ textAlign: 'center' }}>
							{t(LOOKS[option])}
						</Text>
					</Pressable>
				))}
			</View>
		</Sheet>
	);
}

function Swatch({ look }: { look: Look }) {
	const halves = look === 'auto' ? (['light', 'dark'] as const) : ([look, look] as const);
	return (
		<View style={styles.swatch}>
			{halves.map((half, i) => {
				const p = paletteOf(half);
				return (
					<View key={i} style={[styles.half, { backgroundColor: p.background }]}>
						<View style={[styles.stripe, { backgroundColor: p.soft }]} />
						<View style={[styles.stripe, { backgroundColor: p.button }]} />
					</View>
				);
			})}
		</View>
	);
}

function DeleteSheet({ phone, onClose }: { phone: string; onClose: () => void }) {
	const { t } = useI18n();
	const open = useMutation({
		mutationFn: () => Linking.openURL(accountDeletionUrl(phone)),
		onSuccess: onClose,
	});
	return (
		<Sheet title={t('Удалить аккаунт')} onClose={onClose}>
			<Text>
				{t(
					'Имя, телефон и переписка будут удалены, будущие записи отменены, профиль мастера скрыт. Восстановить аккаунт невозможно.',
				)}
			</Text>
			<Text variant="small">
				{t('Удаление подтверждается кодом из SMS на нашей странице в браузере.')}
			</Text>
			<ActionError error={open.error} />
			<Button title={t('Перейти к удалению')} kind="danger" onPress={() => open.mutate()} />
			<Button title={t('Не удалять')} kind="secondary" onPress={onClose} />
		</Sheet>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', alignItems: 'center' },
	looks: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
	look: {
		width: '32%',
		alignItems: 'center',
		gap: 8,
		paddingVertical: 8,
		borderRadius: 18,
		borderWidth: 2,
	},
	swatch: {
		width: 64,
		height: 64,
		borderRadius: 32,
		borderWidth: 1.5,
		borderColor: '#88888888',
		overflow: 'hidden',
		flexDirection: 'row',
	},
	half: { flex: 1, justifyContent: 'center', gap: 8 },
	stripe: { height: 11 },
});
