import { type CountryCode, getCountries, getCountryCallingCode } from 'libphonenumber-js';
import { type ComponentProps, useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '@/i18n';
import { countryName, englishCountryName } from '@/lib/countries';
import { HOME_COUNTRY, normalizePhone } from '@/lib/phone';
import { Button, Field } from '@/ui/controls';
import { Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

type Props = Omit<ComponentProps<typeof Field>, 'label' | 'value' | 'onChangeText' | 'onChange'> & {
  label?: string;
  value: string;
  /** `phone` is the E.164 form, or null while the number is incomplete. */
  onChange: (text: string, phone: string | null) => void;
};

/** A phone number with the choice of the country it belongs to when typed without "+". */
export function PhoneField({ label, value, onChange, hint, ...field }: Props) {
  const { t, language } = useI18n();
  const [country, setCountry] = useState<CountryCode>(HOME_COUNTRY);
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
        title={`${t('Код страны')}: ${countryName(country, language.locale)} ${code(country)}`}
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
        <CountrySheet locale={language.locale} onChoose={choose} onClose={() => setOpen(false)} />
      ) : null}
    </View>
  );
}

function CountrySheet(props: {
  locale: string;
  onChoose: (country: CountryCode) => void;
  onClose: () => void;
}) {
  const { locale, onChoose, onClose } = props;
  const { t } = useI18n();
  const [text, setText] = useState('');
  const needle = text.trim().toLowerCase().replace(/^\+/, '');
  const found = getCountries()
    .map((country) => ({
      country,
      name: countryName(country, locale),
      code: getCountryCallingCode(country),
    }))
    .filter(
      ({ country, name, code }) =>
        `${name} ${englishCountryName(country)} ${country}`.toLowerCase().includes(needle) ||
        code.startsWith(needle),
    )
    .sort(
      (a, b) =>
        Number(b.country === HOME_COUNTRY) - Number(a.country === HOME_COUNTRY) ||
        a.name.localeCompare(b.name),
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
