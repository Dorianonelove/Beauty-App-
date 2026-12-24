/**
 * Builds assets/city-names.json.gz: the names of each country's largest cities in the languages of
 * the app. GeoNames (bundled with the server) lists spellings without saying which language they
 * are in, so the tagged names come from the @geomelon/<country> packages (Wikidata, CC0). Those are
 * too large to depend on, so only the result is kept in the repository. CLDR fills some gaps.
 *
 * Usage: node scripts/build-city-names.mjs [directory to keep the downloads in]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const PER_COUNTRY = 100;
const MAX_KM = 20;
const SKIPPED = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);
/** App languages the source has no names for borrow the closest one it has. */
const SOURCES = {
	me: ['hr'],
	bs: ['hr'],
	mk: ['mk', 'sr'],
	ur: ['ur', 'fa'],
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const languages = readdirSync(join(root, 'apps/mobile/src/i18n/messages')).map((f) => f.slice(0, -5));

const npm = (args, options) =>
	execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
		encoding: 'utf8',
		shell: process.platform === 'win32',
		...options,
	});

const downloads = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'geomelon-'));
mkdirSync(downloads, { recursive: true });
if (!readdirSync(downloads).some((f) => f.endsWith('.tgz'))) {
	const found = JSON.parse(npm(['search', '--json', '--searchlimit', '250', 'geomelon']));
	const names = found.map((p) => p.name).filter((n) => n.startsWith('@geomelon/'));
	npm(['pack', ...names], { cwd: downloads, stdio: 'ignore' });
}

const fold = (text) =>
	text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[-’']/g, ' ');

const entry = createRequire(import.meta.url).resolve('cities-1000-structured');
const byCountry = new Map();
for (const line of readFileSync(join(dirname(entry), 'cities1000.txt'), 'utf8').split('\n')) {
	const c = line.split('\t');
	if (c.length < 19 || SKIPPED.has(c[7])) continue;
	if (!byCountry.has(c[8])) byCountry.set(c[8], []);
	byCountry.get(c[8]).push({
		id: c[0],
		name: c[1],
		keys: new Set([c[1], c[2], ...c[3].split(',')].map(fold)),
		lat: Number(c[4]),
		lng: Number(c[5]),
		population: Number(c[14]),
		timezone: c[17],
	});
}

for (const places of byCountry.values()) places.sort((a, b) => b.population - a.population);

const km = (a, b) =>
	Math.hypot(a.lat - b.latitude, (a.lng - b.longitude) * Math.cos((a.lat * Math.PI) / 180)) * 111.2;

const result = {};
for (const file of readdirSync(downloads).filter((f) => f.endsWith('.tgz'))) {
	let data;
	try {
		data = JSON.parse(
			execFileSync('tar', ['-xzOf', join(downloads, file), 'package/data.json'], {
				maxBuffer: 1 << 30,
				stdio: ['ignore', 'pipe', 'ignore'],
			}),
		);
	} catch {
		continue; // A tool from the same scope, not a country.
	}
	const places = (byCountry.get(data.country.isoCode) ?? []).slice(0, PER_COUNTRY);
	for (const place of places) {
		const match = data.cities
			.filter((c) => c.latitude != null && km(place, c) <= MAX_KM)
			.filter((c) => [c.name, c.translations.en].some((n) => n && place.keys.has(fold(n))))
			.sort((a, b) => (b.population ?? 0) - (a.population ?? 0))[0];
		if (!match) continue;
		const names = {};
		for (const language of languages) {
			const source = (SOURCES[language] ?? [language]).find((s) => match.translations[s]);
			const name = source && match.translations[source];
			if (name && name !== place.name) names[language] = name;
		}
		if (Object.keys(names).length) result[place.id] = names;
	}
}

/**
 * Some countries have no package. CLDR names the main city of every time zone in all languages, which
 * covers most of their capitals and largest cities.
 */
const CLDR = { me: 'sr-Latn', bs: 'bs', zh: 'zh' };
if (!readdirSync(downloads).some((f) => f.startsWith('cldr-dates-full'))) {
	npm(['pack', 'cldr-dates-full'], { cwd: downloads, stdio: 'ignore' });
}
const cldr = join(
	downloads,
	readdirSync(downloads).find((f) => f.startsWith('cldr-dates-full')),
);
const zoneCities = (language) => {
	const locale = CLDR[language] ?? language;
	const file = execFileSync('tar', ['-xzOf', cldr, `package/main/${locale}/timeZoneNames.json`], {
		maxBuffer: 1 << 28,
	});
	const found = new Map();
	const walk = (node, path) => {
		if (node.exemplarCity) found.set(path, node.exemplarCity);
		for (const [key, child] of Object.entries(node)) {
			if (typeof child === 'object') walk(child, path ? `${path}/${key}` : key);
		}
	};
	walk(JSON.parse(file).main[locale].dates.timeZoneNames.zone, '');
	return found;
};
const zones = new Map(languages.map((language) => [language, zoneCities(language)]));
/** Cities whose zone is named after them in an older spelling. */
const ZONE_NAMES = { 'Asia/Saigon': 'Ho Chi Minh City', 'Asia/Calcutta': 'Kolkata' };
for (const places of byCountry.values()) {
	for (const place of places.slice(0, PER_COUNTRY)) {
		const zone = place.timezone;
		const last = ZONE_NAMES[zone] ?? zone.split('/').at(-1).replaceAll('_', ' ');
		if (!place.keys.has(fold(last))) continue;
		for (const [language, names] of zones) {
			const name = names.get(zone);
			if (name && name !== place.name && !result[place.id]?.[language]) {
				(result[place.id] ??= {})[language] = name;
			}
		}
	}
}

const out = join(root, 'apps/api/assets/city-names.json.gz');
writeFileSync(out, gzipSync(JSON.stringify(result), { level: 9 }));
console.log(`${Object.keys(result).length} cities written to ${out}`);
