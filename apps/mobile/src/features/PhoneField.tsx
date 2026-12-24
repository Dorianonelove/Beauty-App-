import type { LanguageCode } from '@beauty/contract';
import { type CountryCode, getCountries, getCountryCallingCode } from 'libphonenumber-js';
import { type ComponentProps, useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '@/i18n';
import { countryName, englishCountryName } from '@/lib/countries';
import { useCity } from '@/lib/city';
import { HOME_COUNTRY, normalizePhone } from '@/lib/phone';
import { Button, Field } from '@/ui/controls';
import { Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

type Props = Omit<ComponentProps<typeof Field>, 'label' | 'value' | 'onChangeText' | 'onChange'> & {
	label?: string;
	value: string;
	onChange: (text: string, phone: string | null) => void;
};

export function PhoneField({ label, value, onChange, hint, ...field }: Props) {
	const { t, language } = useI18n();
	const home = (useCity().city?.countryCode ?? HOME_COUNTRY) as CountryCode;
	const [chosen, setCountry] = useState<CountryCode | null>(null);
	const country = chosen ?? home;
	const [open, setOpen] = useState(false);
	const phone = normalizePhone(value, country);
	const code = (of: CountryCode) => `+${getCountryCallingCode(of)}`;

	function choose(next: CountryCode) {
		setCountry(next);
		setOpen(false);
		onChange(value, normalizePhone(value, next));
	}
	return (
		<View style={{ gap: 8 }}>
			<Button
				title={`${t('Код страны')}: ${countryName(country, language.code)} ${code(country)}`}
				compact
				kind="secondary"
				onPress={() => setOpen(true)}
			/>
			<Field
				label={label ?? t('Номер телефона')}
				{...field}
				value={value}
				onChangeText={(text) => onChange(text, normalizePhone(text, country))}
				keyboardType="phone-pad"
				textContentType="telephoneNumber"
				autoComplete="tel"
				maxLength={24}
				hint={hint}
			/>
			{phone ? <Text variant="small">{`\u2066${phone}\u2069`}</Text> : null}
			{open ? (
				<CountrySheet
					home={home}
					language={language.code}
					onChoose={choose}
					onClose={() => setOpen(false)}
				/>
			) : null}
		</View>
	);
}

function CountrySheet(props: {
	home: CountryCode;
	language: LanguageCode;
	onChoose: (country: CountryCode) => void;
	onClose: () => void;
}) {
	const { home, language, onChoose, onClose } = props;
	const { t } = useI18n();
	const [text, setText] = useState('');
	const needle = text.trim().toLowerCase().replace(/^\+/, '');
	const found = getCountries()
		.map((country) => ({
			country,
			name: countryName(country, language),
			code: getCountryCallingCode(country),
		}))
		.filter(
			({ country, name, code }) =>
				`${name} ${englishCountryName(country)} ${country}`.toLowerCase().includes(needle) ||
				code.startsWith(needle),
		)
		.sort(
			(a, b) => Number(b.country === home) - Number(a.country === home) || a.name.localeCompare(b.name),
		);
	return (
		<Sheet title={t('Код страны')} onClose={onClose}>
			<Field label={t('Поиск')} value={text} onChangeText={setText} autoCorrect={false} />
			{found.map(({ country, name, code }) => (
				<Button
					key={country}
					title={`${name} +${code}`}
					compact
					kind="secondary"
					onPress={() => onChoose(country)}
				/>
			))}
		</Sheet>
	);
}
