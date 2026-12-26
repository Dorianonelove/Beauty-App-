import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

const usage =
	'Usage: npm run i18n:add -- --code sv --locale sv-SE --name Svenska --search swedish --flag se.svg [--rtl]';
const { values } = parseArgs({
	options: {
		code: { type: 'string' },
		locale: { type: 'string' },
		name: { type: 'string' },
		search: { type: 'string' },
		flag: { type: 'string' },
		rtl: { type: 'boolean', default: false },
	},
});
const { code, locale, name, search, flag, rtl } = values;

function fail(message) {
	console.error(message);
	process.exit(1);
}
if (!code || !locale || !name || !search || !flag) fail(usage);
if (!/^[a-z]{2,3}$/.test(code)) fail('--code must be a 2 or 3 letter language code');

const i18n = 'apps/mobile/src/i18n';
const target = `${i18n}/messages/${code}.json`;
if (existsSync(target)) fail(`Language "${code}" already exists`);
const svg = readFileSync(flag, 'utf8')
	.trim()
	.replace(/\s*\n\s*/g, '');

const quote = (text) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

/** Returns the new file content; nothing is written until every file has its anchor. */
function insert(path, anchor, addition) {
	const source = readFileSync(path, 'utf8');
	const match = anchor.exec(source);
	if (!match) fail(`Could not find the insertion point in ${path}`);
	return [path, source.slice(0, match.index) + addition + source.slice(match.index)];
}

const identifier = `messages_${code}`;
const languages = `${i18n}/languages.ts`;
const [, withImport] = insert(
	languages,
	/\r?\nexport type Message =/,
	`import ${identifier} from './messages/${code}.json';\n`,
);
const entry = `\n\t{ code: '${code}', name: ${quote(name)}, locale: ${quote(locale)}, search: ${quote(search)}, messages: ${identifier}${rtl ? ', rtl: true' : ''} },`;
const end = /\r?\n\];\r?\nconst byCode/.exec(withImport);
if (!end) fail(`Could not find the list of languages in ${languages}`);

const files = [
	insert(
		'packages/contract/src/common.ts',
		/\r?\n\] as const;[^\n]*\r?\nexport const languageCode/,
		`\n\t'${code}',`,
	),
	insert('packages/contract/src/flags.ts', /\r?\n\};/, `\n\t${code}: ${quote(svg)},`),
	[languages, withImport.slice(0, end.index) + entry + withImport.slice(end.index)],
	[target, readFileSync(`${i18n}/messages/en.json`, 'utf8')],
];
for (const [path, content] of files) writeFileSync(path, content);

execFileSync(process.execPath, ['scripts/build-country-names.mjs'], { stdio: 'inherit' });

console.log(`Added "${code}". Now translate ${target}: it still holds the English phrases.`);
