import { getCountries } from 'libphonenumber-js';
import { LANGUAGES } from '@/i18n/languages';
import { countryName } from '@/lib/countries';

it('has country names in every language without help from the engine', () => {
	expect(countryName('DE', 'ru')).toBe('Германия');
	expect(countryName('DE', 'uk')).toBe('Німеччина');
	for (const { code } of LANGUAGES) {
		const missing = getCountries().filter((c) => countryName(c, code) === c);
		expect([code, missing]).toEqual([code, []]);
	}
});
