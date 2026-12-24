// Country names for every language of the app. The phone's JavaScript engine (Hermes) has no
// Intl.DisplayNames, so they are taken from Node's copy of CLDR and shipped with the app.
import { readFileSync, writeFileSync } from 'node:fs';
import { getCountries } from '../node_modules/libphonenumber-js/min/index.js';

const i18n = 'apps/mobile/src/i18n';
const languages = [
	...readFileSync(`${i18n}/languages.ts`, 'utf8').matchAll(
		/code: '(\w+)',\s+name: [^}]*?locale: '([\w-]+)'/g,
	),
];

const names = {};
for (const [, code, locale] of languages) {
	if (Intl.DisplayNames.supportedLocalesOf(locale).length === 0) throw new Error(`No names for ${locale}`);
	const of = new Intl.DisplayNames([locale], { type: 'region', fallback: 'none' });
	names[code] = Object.fromEntries(
		getCountries()
			.map((country) => [country, of.of(country)])
			.filter(([, name]) => name),
	);
}
writeFileSync(`${i18n}/countries.json`, `${JSON.stringify(names)}\n`);
console.log(`Country names for ${languages.length} languages`);
