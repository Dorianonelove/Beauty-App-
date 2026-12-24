import { type CountryCode, parsePhoneNumberFromString } from 'libphonenumber-js';

/** Where numbers without a country code belong by default: the first city is in Montenegro. */
export const HOME_COUNTRY: CountryCode = 'ME';

/**
 * Accepts a phone the way people type it: with "+", with "00", or in the domestic form of the chosen
 * country. Returns E.164, or null while the number is incomplete or has a wrong length.
 */
export function normalizePhone(input: string, country: CountryCode = HOME_COUNTRY): string | null {
  const text = input.trim().replace(/^00/, '+');
  const parsed = parsePhoneNumberFromString(text, { defaultCountry: country, extract: false });
  return parsed?.isPossible() ? parsed.number : null;
}
