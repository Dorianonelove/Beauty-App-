import {
	type AppConfig,
	type City,
	type MasterSettingsBody,
	masterSettingsBody,
	type MyMaster,
} from '@beauty/contract';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useConfig, useMyMaster, useSaveMaster } from '@/api/queries';
import { CityPicker } from '@/features/CityPicker';
import { PhoneField } from '@/features/PhoneField';
import { LanguageChips } from '@/features/FilterChips';
import { useI18n } from '@/i18n';
import { cityLabel, useCity } from '@/lib/city';
import { askLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { Button, Checkbox, Field } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function SettingsScreen() {
	const { me } = useSession();
	const { t, language } = useI18n();
	const config = useConfig();
	const master = useMyMaster();
	const { city } = useCity();
	if (config.data && city && me && (master.data || !me.isMaster)) {
		const initial = master.data ?? {
			name: me.name ?? '',
			cityId: city.id,
			about: '',
			phone: null,
			languages: [language.code],
			address: '',
			location: null,
			kidsAllowed: false,
			parking: false,
			sterileTools: false,
			manualConfirmation: false,
			hotDiscount: false,
		};
		const saved = master.data
			? { name: master.data.cityName, names: master.data.cityNames, currency: master.data.currency }
			: city;
		const hasServices = Boolean(master.data?.services.length);
		return (
			<SettingsForm
				initial={initial}
				rules={config.data.rules}
				saved={saved}
				hasServices={hasServices}
			/>
		);
	}
	const error = config.error ?? master.error;
	return (
		<Screen title={t('О себе и адрес')}>
			{error ? (
				<Failure
					error={error}
					onRetry={() => void Promise.all([config.refetch(), master.refetch()])}
				/>
			) : (
				<Loading />
			)}
		</Screen>
	);
}

interface FormProps {
	initial: MasterSettingsBody;
	rules: AppConfig['rules'];
	saved: Pick<City, 'name' | 'names' | 'currency'>;
	hasServices: boolean;
}
function SettingsForm({ initial, rules, saved, hasServices }: FormProps) {
	const { t, language } = useI18n();
	const goBack = useGoBack();
	const { me, setMe } = useSession();
	const [form, setForm] = useState<MasterSettingsBody>(() => ({
		name: initial.name,
		cityId: initial.cityId,
		about: initial.about,
		phone: initial.phone,
		languages: initial.languages,
		address: initial.address,
		location: initial.location,
		kidsAllowed: initial.kidsAllowed,
		parking: initial.parking,
		sterileTools: initial.sterileTools,
		manualConfirmation: initial.manualConfirmation,
		hotDiscount: initial.hotDiscount,
	}));
	const [phoneText, setPhoneText] = useState(initial.phone ?? '');
	const phoneProblem = phoneText.trim() !== '' && form.phone === null;
	const [picking, setPicking] = useState(false);
	const [movedTo, setMovedTo] = useState<City | null>(null);
	const moved = movedTo !== null && form.cityId !== initial.cityId;
	const [locating, setLocating] = useState(false);
	const [locationFailed, setLocationFailed] = useState(false);
	const set = <K extends keyof MasterSettingsBody>(key: K, value: MasterSettingsBody[K]) =>
		setForm((old) => ({ ...old, [key]: value }));
	const save = useSaveMaster((body: MasterSettingsBody) => api.put<MyMaster>('/master', body));

	async function locate() {
		setLocating(true);
		const point = await askLocation();
		setLocating(false);
		setLocationFailed(!point);
		if (point) set('location', point);
	}

	function move(to: City) {
		const back = to.id === initial.cityId;
		// The old address and map point belong to the old city.
		setForm((old) => ({
			...old,
			cityId: to.id,
			address: back ? initial.address : '',
			location: back ? initial.location : null,
		}));
		setMovedTo(to);
		setPicking(false);
	}
	if (picking) return <CityPicker onPick={move} onCancel={() => setPicking(false)} />;
	return (
		<Screen
			title={t('О себе и адрес')}
			footer={
				<>
					<ActionError error={save.error} />
					<Button
						title={t('Сохранить')}
						disabled={phoneProblem || !masterSettingsBody.safeParse(form).success}
						loading={save.isPending}
						onPress={() =>
							save.mutate(form, {
								onSuccess: () => {
									if (me) setMe({ ...me, isMaster: true });
									goBack();
								},
							})
						}
					/>
				</>
			}
		>
			<Field label={t('Имя')} value={form.name} onChangeText={(v) => set('name', v)} maxLength={60} />
			<View style={{ gap: 8 }}>
				<Text variant="strong">
					{t('Ваш город')}: {cityLabel(movedTo ?? saved, language.code)}
				</Text>
				<Button
					title={t('Сменить город')}
					compact
					kind="secondary"
					onPress={() => setPicking(true)}
				/>
				{moved ? (
					<Text variant="small">{t('Укажите новый адрес и отметьте место на карте.')}</Text>
				) : null}
				{moved && hasServices && movedTo.currency !== saved.currency ? (
					<Text role="alert" color="danger">
						{t(
							'В этом городе используется другая валюта ({0}). Услуги будут удалены: добавьте их заново с новыми ценами.',
							movedTo.currency,
						)}
					</Text>
				) : null}
			</View>
			<PhoneField
				label={t('Телефон для клиентов')}
				value={phoneText}
				onChange={(text, next) => {
					setPhoneText(text);
					set('phone', next);
				}}
				placeholder="067 123 456"
				hint={t('Номер будет виден всем, по нему смогут звонить. Поле необязательное.')}
			/>
			<View style={{ gap: 8 }}>
				<Text variant="label">{t('Языки мастера')}</Text>
				<Text variant="small">{t('На каких языках вы говорите с клиентами?')}</Text>
				<LanguageChips value={form.languages} onChange={(v) => set('languages', v)} />
			</View>
			<Field
				label={t('Точный адрес')}
				value={form.address}
				onChangeText={(v) => set('address', v)}
				placeholder={t('Улица, дом, вход, этаж')}
				maxLength={200}
				hint={t('Адрес и место на карте увидят все.')}
			/>
			<Box>
				<Text variant="strong">
					{t(form.location ? 'Место на карте отмечено' : 'Отметьте место на карте')}
				</Text>
				<Text variant="small">
					{t('Нажмите, когда будете на рабочем месте. Так клиенты найдут вас на карте.')}
				</Text>
				{locationFailed ? (
					<Text role="alert" color="danger">
						{t('Разрешите доступ к местоположению в настройках телефона.')}
					</Text>
				) : null}
				<Button
					title={t(form.location ? 'Отметить заново' : 'Я сейчас на рабочем месте')}
					compact
					kind="secondary"
					loading={locating}
					onPress={() => void locate()}
				/>
			</Box>
			<Field
				label={t('О себе')}
				value={form.about}
				onChangeText={(v) => set('about', v)}
				multiline
				maxLength={1000}
				placeholder={t('Опыт, материалы, как проходит визит')}
			/>
			<Checkbox
				label={t('Можно с ребёнком')}
				accessibilityLabel={t('Можно с ребёнком')}
				value={form.kidsAllowed}
				onChange={(v) => set('kidsAllowed', v)}
			/>
			<Checkbox
				label={t('Парковка')}
				accessibilityLabel={t('Парковка')}
				value={form.parking}
				onChange={(v) => set('parking', v)}
			/>
			<Checkbox
				label={t('Стерильность')}
				hint={t('Пакет с инструментами вскрываете при клиенте')}
				accessibilityLabel={t('Стерильность')}
				value={form.sterileTools}
				onChange={(v) => set('sterileTools', v)}
			/>
			<Checkbox
				label={t('Подтверждать записи вручную')}
				hint={t('На ответ есть {0} ч. Потом заявка отменится сама.', rules.manualConfirmHours)}
				accessibilityLabel={t('Подтверждать записи вручную')}
				value={form.manualConfirmation}
				onChange={(v) => set('manualConfirmation', v)}
			/>
			<Checkbox
				label={`${t('Свободное время со скидкой')}, −${rules.hotDiscountPercent}%`}
				hint={t(
					'При отмене записи на сегодня или завтра время будет предложено другим клиентам со скидкой.',
				)}
				accessibilityLabel={`${t('Свободное время со скидкой')}, −${rules.hotDiscountPercent}%`}
				value={form.hotDiscount}
				onChange={(v) => set('hotDiscount', v)}
			/>
		</Screen>
	);
}
