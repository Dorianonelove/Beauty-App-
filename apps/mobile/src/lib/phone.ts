import { type CountryCode, parsePhoneNumberFromString } from 'libphonenumber-js';

export const HOME_COUNTRY: CountryCode = 'ME';

export function normalizePhone(input: string, country: CountryCode = HOME_COUNTRY): string | null {
	const text = input.trim().replace(/^00/, '+');
	const parsed = parsePhoneNumberFromString(text, { defaultCountry: country, extract: false });
	return parsed?.isPossible() ? parsed.number : null;
}
