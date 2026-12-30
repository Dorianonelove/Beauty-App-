import {
	CATEGORY_CODES,
	CATEGORY_NAMES,
	type CategoryCode,
	LANGUAGE_CODES,
	type LanguageCode,
	SERVICE_TITLES,
} from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMasterCount } from '@/api/queries';
import { addDays, capitalize, currencySymbol, languageOf, useI18n } from '@/i18n';
import { Flag } from '@/i18n/Flag';
import { useCity } from '@/lib/city';
import { FLAG_FILTERS, type FlagFilter, type PriceRange, useFilters } from '@/lib/filters';
import { Button, Chip, Field } from '@/ui/controls';
import { Chips, Sheet } from '@/ui/layout';
import { RangeSlider } from '@/ui/RangeSlider';
import { Text } from '@/ui/Text';

/** How many days ahead can be picked by date. */
const DATE_CHOICES = 14;
/** Languages shown before the whole list is opened. */
const FIRST_LANGUAGES = 4;

interface SheetProps {
	onClose: () => void;
}

export function FiltersSheet({ onClose }: SheetProps) {
	const { t } = useI18n();
	const f = useFilters();
	const found = useMasterCount(f.query);
	const [allLanguages, setAllLanguages] = useState(false);

	function close() {
		const { min, max } = f.price;
		if (max !== null && min > max) f.set({ price: { min: max, max: min } });
		onClose();
	}

	return (
		<Sheet
			title={t('Фильтры')}
			onClose={close}
			footer={<SheetActions total={found?.total} onReset={f.clearFilters} onShow={close} />}
		>
			{found ? <When today={found.today} /> : null}
			<Text variant="strong">{t('Цена')}</Text>
			<PriceRangePicker ceilingMinor={found?.priceCeilingMinor ?? 0} />
			<Text variant="strong">{t('Языки мастера')}</Text>
			<LanguageChips
				value={f.languages}
				onChange={(next) => f.set({ languages: next })}
				{...(allLanguages ? {} : { limit: FIRST_LANGUAGES, onMore: () => setAllLanguages(true) })}
			/>
			<Text variant="strong">{t('Дополнительно')}</Text>
			<Chips>
				{(Object.keys(FLAG_FILTERS) as FlagFilter[]).map((k) => (
					<Chip
						key={k}
						title={t(FLAG_FILTERS[k])}
						selected={f.flags.has(k)}
						onPress={() => f.toggle(k)}
					/>
				))}
			</Chips>
		</Sheet>
	);
}

function When({ today }: { today: string }) {
	const { t, day } = useI18n();
	const { date, set } = useFilters();
	const tomorrow = addDays(today, 1);
	const later = date !== null && date !== today && date !== tomorrow;
	const [picking, setPicking] = useState(later);
	const chip = (value: string) => (
		<Chip
			key={value}
			title={capitalize(day(value, today))}
			selected={date === value}
			onPress={() => set({ date: date === value ? null : value })}
		/>
	);
	return (
		<>
			<Text variant="strong">{t('Когда')}</Text>
			<Chips>
				{chip(today)}
				{chip(tomorrow)}
				<Chip
					title={t('Выбрать дату')}
					icon="calendar"
					selected={later}
					onPress={() => setPicking(!picking)}
				/>
			</Chips>
			{picking ? (
				<Chips>
					{Array.from({ length: DATE_CHOICES - 2 }, (_, i) => chip(addDays(today, i + 2)))}
				</Chips>
			) : null}
		</>
	);
}

function SheetActions({
	total,
	onReset,
	onShow,
}: {
	total?: number | undefined;
	onReset: () => void;
	onShow: () => void;
}) {
	const { t } = useI18n();
	return (
		<>
			<Button title={t('Сбросить')} kind="secondary" onPress={onReset} />
			<View style={styles.fill}>
				<Button title={t('Показать мастеров: {0}', total ?? '…')} onPress={onShow} />
			</View>
		</>
	);
}

export function ServicesSheet({ onClose }: SheetProps) {
	const { t, tr, matching } = useI18n();
	const f = useFilters();
	const found = useMasterCount(f.query);
	const [search, setSearch] = useState('');
	const needle = search.trim();

	const groups = CATEGORY_CODES.map((code) => {
		const all: readonly string[] = SERVICE_TITLES[code];
		const whole = !needle || matching(needle, [CATEGORY_NAMES[code]]).length > 0;
		return { code, titles: whole ? all : matching(needle, all) };
	}).filter((g) => g.titles.length > 0);

	const toggle = (title: string) => {
		const titles = f.titles.includes(title) ? f.titles.filter((x) => x !== title) : [...f.titles, title];
		// Services from several groups may be picked, so no single category can stay selected.
		f.set({ category: null, titles });
	};
	const pickCategory = (code: CategoryCode) => f.set({ category: f.category === code ? null : code });

	return (
		<Sheet
			title={t('Все услуги')}
			onClose={onClose}
			footer={
				<SheetActions
					total={found?.total}
					onReset={() => f.set({ category: null })}
					onShow={onClose}
				/>
			}
		>
			<Field
				label={t('Найти услугу')}
				value={search}
				onChangeText={setSearch}
				autoCorrect={false}
				maxLength={80}
			/>
			{groups.map(({ code, titles }) => (
				<View key={code} style={styles.group}>
					<Text variant="strong">{t(CATEGORY_NAMES[code])}</Text>
					<Chips>
						<Chip
							title={t('Все')}
							selected={f.category === code}
							onPress={() => pickCategory(code)}
						/>
						{titles.map((title) => (
							<Chip
								key={title}
								title={tr(title)}
								selected={f.titles.includes(title)}
								onPress={() => toggle(title)}
							/>
						))}
					</Chips>
				</View>
			))}
		</Sheet>
	);
}

const useCurrency = () => useCity().city?.currency ?? 'EUR';

/** Rounds the city's dearest price up to 1, 2 or 5 times a power of ten: the end of the slider. */
function sliderTop(ceilingMinor: number): number {
	const value = Math.max(ceilingMinor / 100, 100);
	const base = 10 ** Math.floor(Math.log10(value));
	return [1, 2, 5, 10].map((k) => k * base).find((top) => top >= value)!;
}

function PriceRangePicker({ ceilingMinor }: { ceilingMinor: number }) {
	const { t } = useI18n();
	const { price, set } = useFilters();
	const currency = useCurrency();
	const top = sliderTop(ceilingMinor);
	const change = (next: PriceRange) => set({ price: next });
	const digits = (text: string) => Number(text.replace(/\D/g, '').slice(0, 9));
	const symbol = currencySymbol(currency);
	return (
		<>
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
		</>
	);
}

interface LanguageChipsProps {
	value: readonly LanguageCode[];
	onChange: (value: LanguageCode[]) => void;
	/** Shows only this many languages, besides the chosen ones, until asked for the rest. */
	limit?: number;
	onMore?: () => void;
}
export function LanguageChips({ value, onChange, limit, onMore }: LanguageChipsProps) {
	const { t, language } = useI18n();
	const first: readonly LanguageCode[] = [language.code, 'en', 'uk', 'ru'];
	const rank = (c: LanguageCode) => (first.includes(c) ? first.indexOf(c) : first.length);
	const codes = [...LANGUAGE_CODES]
		.sort((a, b) => rank(a) - rank(b))
		.filter((c, i) => limit === undefined || i < limit || value.includes(c));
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
			{limit === undefined ? null : (
				<Chip title={t('Все языки')} trailing="down" selected={false} onPress={() => onMore?.()} />
			)}
		</Chips>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', gap: 12 },
	fill: { flex: 1 },
	group: { gap: 8 },
});
