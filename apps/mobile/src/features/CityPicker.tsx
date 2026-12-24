import type { ChooseCityBody, City, CityOption } from '@beauty/contract';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
import { type CountryCode, getCountries } from 'libphonenumber-js';
import { useDeferredValue, useState } from 'react';
import { api } from '@/api/client';
import { useI18n } from '@/i18n';
import { guessLanguage } from '@/i18n/languages';
import { useCity } from '@/lib/city';
import { countryName, englishCountryName } from '@/lib/countries';
import { askLocation } from '@/lib/location';
import { Button, Field, LinkButton } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen } from '@/ui/layout';
import { Logo } from '@/ui/Logo';
import { Text } from '@/ui/Text';

/** The country of the phone's settings, offered at the top of the list. */
function deviceCountry(): CountryCode | undefined {
	const region = getLocales()[0]?.regionCode;
	return getCountries().find((c) => c === region);
}

/** The spelling the person typed, or else the app's own, with the Latin one beside it. */
function optionTitle({ name, localName, appName, region }: CityOption): string {
	const shown = localName ?? appName;
	const title = shown && shown !== name ? `${shown} (${name})` : name;
	return region ? `${title}, ${region}` : title;
}

/** On the first start it greets; later it opens from the catalog or the profile. */
interface PickerProps {
	first?: boolean;
	onDone?: () => void;
	/** Takes the city instead of making it the one to browse: for a master who moves. */
	onPick?: (city: City) => void;
	onCancel?: () => void;
}
export function CityPicker({ first = false, onDone, onPick, onCancel }: PickerProps) {
	const { t, language } = useI18n();
	const { choose } = useCity();
	const [country, setCountry] = useState<CountryCode | null>(null);
	const [text, setText] = useState('');
	const needle = useDeferredValue(text.trim());
	const found = useQuery({
		queryKey: ['cities', country, needle, language.code],
		queryFn: () =>
			api.get<{ items: CityOption[] }>('/cities', {
				country: country!,
				q: needle,
				lang: language.code,
			}),
		enabled: country !== null,
		staleTime: Infinity,
	});
	const pick = useMutation({
		mutationFn: async (from: (ChooseCityBody & { as?: string | null }) | 'location') => {
			if (from !== 'location') {
				const { as, ...body } = from;
				const city = await api.post<City>('/cities', body);
				// Shown the way it was searched for.
				return as ? { ...city, name: as } : city;
			}
			const point = await askLocation();
			return point ? api.post<City>('/cities', point) : null;
		},
		onSuccess: (city) => {
			if (!city) return;
			(onPick ?? choose)(city);
			onDone?.();
		},
	});

	// A second press while the first is on its way does nothing.
	function choosePlace(from: Parameters<typeof pick.mutate>[0]) {
		if (!pick.isPending) pick.mutate(from);
	}
	function open(next: CountryCode | null) {
		setCountry(next);
		setText('');
	}
	const title = t(country ? 'Выберите город' : 'Выберите страну');
	const own = deviceCountry();
	// People also search in the phone's language after choosing another one for the app.
	const phone = guessLanguage(getLocales().map((l) => l.languageTag));
	const lower = text.trim().toLowerCase();
	const countries = country
		? []
		: getCountries()
				.map((code) => ({ code, name: countryName(code, language.code) }))
				.filter(({ code, name }) =>
					`${name} ${countryName(code, phone)} ${englishCountryName(code)} ${code}`
						.toLowerCase()
						.includes(lower),
				)
				.sort(
					(a, b) => Number(b.code === own) - Number(a.code === own) || a.name.localeCompare(b.name),
				);
	return (
		<Screen {...(first ? {} : { title })}>
			{first ? (
				<>
					<Logo size={64} />
					<Text variant="title">{title}</Text>
				</>
			) : null}
			{onCancel ? <LinkButton title={t('Назад')} onPress={onCancel} /> : null}
			<Button
				title={t('Определить по местоположению')}
				kind="secondary"
				loading={pick.isPending && pick.variables === 'location'}
				onPress={() => choosePlace('location')}
			/>
			<ActionError error={pick.error} />
			{pick.data === null ? (
				<Text role="alert">{t('Разрешите доступ к местоположению в настройках телефона.')}</Text>
			) : null}
			{country ? (
				<LinkButton title={countryName(country, language.code)} onPress={() => open(null)} />
			) : null}
			<Field label={t('Поиск')} value={text} onChangeText={setText} autoCorrect={false} />
			{countries.map(({ code, name }) => (
				<Button key={code} title={name} compact kind="secondary" onPress={() => open(code)} />
			))}
			{found.data?.items.map((c) => (
				<Button
					key={c.geonameId}
					title={optionTitle(c)}
					compact
					kind="secondary"
					onPress={() =>
						choosePlace({ geonameId: c.geonameId, as: c.appName ? null : c.localName })
					}
				/>
			))}
			{found.isLoading ? <Loading /> : null}
			{found.error ? <Failure error={found.error} onRetry={() => void found.refetch()} /> : null}
			{found.data?.items.length === 0 ? <Text>{t('Такого города не нашлось')}</Text> : null}
		</Screen>
	);
}
