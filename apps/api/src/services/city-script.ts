/**
 * For cities without a tagged name: picks a spelling from the untagged GeoNames list by its script.
 * Only languages whose script or alphabet tells them apart well enough are served.
 */
const ALPHABETS: Partial<Record<string, RegExp>> = {
	ru: /^[а-яё \-’']+$/iu,
	uk: /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя \-’']+$/iu,
	el: /^[\p{Script=Greek} \-]+$/u,
	ko: /^[\p{Script=Hangul} ]+$/u,
	ja: /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー・]+$/u,
	zh: /^\p{Script=Han}+$/u,
	ar: /^(?:(?![پچژگٹڈڑکی])[\p{Script=Arabic} ])+$/u,
	hi: /^[\p{Script=Devanagari} \-]+$/u,
	bn: /^[\p{Script=Bengali} \-]+$/u,
};

const CYRILLIC: Record<string, string> = {
	а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', ё: 'e', є: 'e', ж: 'zh', з: 'z', и: 'i',
	і: 'i', ї: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
	у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e',
	ю: 'yu', я: 'ya',
}; // prettier-ignore

const latin = (text: string) => [...text.toLowerCase()].map((c) => CYRILLIC[c] ?? c).join('');

/** How many single-letter edits turn one string into the other. */
function distance(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			const swap = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
			next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, swap));
		}
		row = next;
	}
	return row[b.length]!;
}

/**
 * The spelling that sounds closest to the Latin name (which also passes over former names), or the
 * shortest one where sounds cannot be compared.
 */
export function namesByScript(name: string, others: readonly string[]): Record<string, string> {
	const found: Record<string, string> = {};
	for (const [language, alphabet] of Object.entries(ALPHABETS)) {
		const fitting = others.filter((other) => alphabet!.test(other));
		if (fitting.length === 0) continue;
		const cyrillic = language === 'ru' || language === 'uk';
		const cost = (other: string) =>
			cyrillic ? distance(latin(other), name.toLowerCase()) : other.length;
		found[language] = fitting.reduce((best, other) => (cost(other) < cost(best) ? other : best));
	}
	return found;
}
