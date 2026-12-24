import { LANGUAGE_CODES, type LanguageCode } from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMasterCount } from '@/api/queries';
import { currencySymbol, languageOf, useI18n } from '@/i18n';
import { Flag } from '@/i18n/Flag';
import { useCity } from '@/lib/city';
import { ANY_PRICE, FLAG_FILTERS, type FlagFilter, type PriceRange, useFilters } from '@/lib/filters';
import { Button, Chip, Field } from '@/ui/controls';
import { Chips, Sheet } from '@/ui/layout';
import { RangeSlider } from '@/ui/RangeSlider';

export function FilterChips({ onlyActive = false }: { onlyActive?: boolean }) {
	const { t, money } = useI18n();
	const f = useFilters();
	const currency = useCurrency();
	const [open, setOpen] = useState<'price' | 'languages' | null>(null);
	const flags = (Object.keys(FLAG_FILTERS) as FlagFilter[]).filter((k) => !onlyActive || f.flags.has(k));
	const { min, max } = f.price;
	const range = max === null ? `${money(min * 100, currency)}+` : `${min} – ${money(max * 100, currency)}`;
	return (
		<>
			<Chip
				title={f.hasPrice ? `${t('Цена')}: ${range}` : t('Цена')}
				selected={f.hasPrice}
				onPress={() => setOpen('price')}
			/>
			<Chip
				title={t('Языки мастера')}
				icon="talk"
				selected={f.languages.length > 0}
				hideTitle={f.languages.length > 0}
				leading={f.languages.map((c) => (
					<Flag key={c} code={c} />
				))}
				onPress={() => setOpen('languages')}
			/>
			{flags.map((k) => (
				<Chip
					key={k}
					title={t(FLAG_FILTERS[k])}
					selected={f.flags.has(k)}
					onPress={() => f.toggle(k)}
				/>
			))}
			{open === 'price' ? <PriceSheet onClose={() => setOpen(null)} /> : null}
			{open === 'languages' ? <LanguagesSheet onClose={() => setOpen(null)} /> : null}
		</>
	);
}

const useCurrency = () => useCity().city?.currency ?? 'EUR';

/** Rounds the city's dearest price up to 1, 2 or 5 times a power of ten: the end of the slider. */
function sliderTop(ceilingMinor: number): number {
	const value = Math.max(ceilingMinor / 100, 100);
	const base = 10 ** Math.floor(Math.log10(value));
	return [1, 2, 5, 10].map((k) => k * base).find((top) => top >= value)!;
}

function PriceSheet({ onClose }: { onClose: () => void }) {
	const { t } = useI18n();
	const { price, set, query } = useFilters();
	const currency = useCurrency();
	const found = useMasterCount(query);
	const top = sliderTop(found?.priceCeilingMinor ?? 0);
	const change = (next: PriceRange) => set({ price: next });
	const digits = (text: string) => Number(text.replace(/\D/g, '').slice(0, 9));
	const symbol = currencySymbol(currency);
	function close() {
		if (price.max !== null && price.min > price.max) change({ min: price.max, max: price.min });
		onClose();
	}
	return (
		<Sheet title={t('Цена')} onClose={close}>
			<View style={styles.row}>
				<View style={styles.fill}>
					<Field
						label={`${t('От')}, ${symbol}`}
						value={price.min ? String(price.min) : ''}
						onChangeText={(v) => change({ ...price, min: digits(v) })}
						placeholder="0"
						keyboardType="number-pad"
					/>
				</View>
				<View style={styles.fill}>
					<Field
						label={`${t('До')}, ${symbol}`}
						value={price.max === null ? '' : String(price.max)}
						onChangeText={(v) => change({ ...price, max: digits(v) || null })}
						placeholder={`${top}+`}
						keyboardType="number-pad"
					/>
				</View>
			</View>
			<RangeSlider
				top={top}
				step={top / 100}
				low={Math.min(price.min, top)}
				high={Math.min(price.max ?? top, top)}
				lowLabel={`${t('От')}, ${symbol}`}
				highLabel={`${t('До')}, ${symbol}`}
				onChange={(low, high) => change({ min: low, max: high >= top ? null : high })}
			/>
			<Button title={t('Мастера: {0}', found?.total ?? '…')} onPress={close} />
			<Button title={t('Сбросить')} kind="secondary" onPress={() => change(ANY_PRICE)} />
		</Sheet>
	);
}

function LanguagesSheet({ onClose }: { onClose: () => void }) {
	const { t } = useI18n();
	const { languages, set, query } = useFilters();
	const count = useMasterCount(query)?.total;
	return (
		<Sheet title={t('Языки мастера')} onClose={onClose}>
			<LanguageChips value={languages} onChange={(next) => set({ languages: next })} />
			<Button title={t('Мастера: {0}', count ?? '…')} onPress={onClose} />
		</Sheet>
	);
}

interface LanguageChipsProps {
	value: readonly LanguageCode[];
	onChange: (value: LanguageCode[]) => void;
}
export function LanguageChips({ value, onChange }: LanguageChipsProps) {
	const own = useI18n().language.code;
	const rank = (c: LanguageCode) => (c === own ? 0 : 1);
	const codes = [...LANGUAGE_CODES].sort((a, b) => rank(a) - rank(b));
	return (
		<Chips>
			{codes.map((c) => (
				<Chip
					key={c}
					title={languageOf(c).name}
					leading={<Flag code={c} />}
					selected={value.includes(c)}
					onPress={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])}
				/>
			))}
		</Chips>
	);
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 }, fill: { flex: 1 } });
