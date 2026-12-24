import type { LanguageCode } from '@beauty/contract';
import type { CountryCode } from 'libphonenumber-js';
import names from '@/i18n/countries.json';

const NAMES: Partial<Record<string, Partial<Record<string, string>>>> = names;

export const englishCountryName = (country: CountryCode): string => countryName(country, 'en');

export function countryName(country: CountryCode, language: LanguageCode): string {
	return NAMES[language]?.[country] ?? NAMES['en']?.[country] ?? country;
}
