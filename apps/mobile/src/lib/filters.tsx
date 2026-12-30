import {
	CATEGORY_CODES,
	CATEGORY_NAMES,
	type CATALOG_SORTS,
	type CatalogQuery,
	type CategoryCode,
	type LanguageCode,
	SERVICE_TITLES,
} from '@beauty/contract';
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useDeferredValue,
	useMemo,
	useState,
} from 'react';
import { useI18n } from '@/i18n';
import { useCity } from '@/lib/city';
import type { Message } from '@/i18n';
import { askLocation, type Point } from './location';

export const FLAG_FILTERS = {
	discounted: 'Только со скидкой',
	near: 'До 1 км',
	kidsAllowed: 'Можно с ребёнком',
	parking: 'Парковка',
	sterileTools: 'Стерильность',
} as const satisfies Record<string, Message>;
export type FlagFilter = keyof typeof FLAG_FILTERS;
export type Sort = (typeof CATALOG_SORTS)[number];
export interface PriceRange {
	min: number;
	max: number | null;
}
export const ANY_PRICE: PriceRange = { min: 0, max: null };

interface Choice {
	text: string;
	category: CategoryCode | null;
	/** Ready-made service titles picked in the list of all services. */
	titles: readonly string[];
	date: string | null;
	flags: ReadonlySet<FlagFilter>;
	languages: readonly LanguageCode[];
	price: PriceRange;
	sort: Sort;
}
const NOTHING: Choice = {
	text: '',
	category: null,
	titles: [],
	date: null,
	flags: new Set(),
	languages: [],
	price: ANY_PRICE,
	sort: 'rating',
};

interface Filters extends Choice {
	set: (change: Partial<Choice>) => void;
	toggle: (flag: FlagFilter) => void;
	setSort: (sort: Sort) => void;
	reset: () => void;
	hasPrice: boolean;
	/** How many of the choices made in the filters sheet are on. */
	activeCount: number;
	clearFilters: () => void;
	point: Point | null;
	locate: () => Promise<Point | null>;
	locationDenied: boolean;
	query: CatalogQuery | null;
}
const FiltersContext = createContext<Filters | null>(null);

export function useFilters(): Filters {
	const value = useContext(FiltersContext);
	if (!value) throw new Error('FiltersProvider is missing');
	return value;
}

const SEARCHABLE = [...CATEGORY_CODES.map((c) => CATEGORY_NAMES[c]), ...Object.values(SERVICE_TITLES).flat()];

export function FiltersProvider({ children }: { children: ReactNode }) {
	const { matching } = useI18n();
	const cityId = useCity().city?.id;
	const [choice, setChoice] = useState(NOTHING);
	// Prices are in the city's currency, so a range typed for another city means nothing.
	const [pricedIn, setPricedIn] = useState(cityId);
	if (pricedIn !== cityId) {
		setPricedIn(cityId);
		setChoice((old) => ({ ...old, price: ANY_PRICE }));
	}
	const [point, setPoint] = useState<Point | null>(null);
	const [locationDenied, setLocationDenied] = useState(false);
	const set = useCallback(
		(change: Partial<Choice>) =>
			// A newly picked category replaces the services picked before it.
			setChoice((old) => ({ ...old, ...('category' in change ? { titles: [] } : {}), ...change })),
		[],
	);
	const text = useDeferredValue(choice.text.trim());
	const { category, titles, date, flags, languages, price, sort } = choice;
	const hasPrice = price.min > 0 || price.max !== null;

	const query = useMemo<CatalogQuery | null>(() => {
		if (!cityId) return null;
		const on = (flag: FlagFilter) => (flags.has(flag) ? ('true' as const) : undefined);
		return {
			cityId,
			sort,
			q: text || undefined,
			terms: matching(text, SEARCHABLE),
			languages: [...languages],
			category: category ?? undefined,
			titles: [...titles],
			date: date ?? undefined,
			discounted: on('discounted'),
			kidsAllowed: on('kidsAllowed'),
			parking: on('parking'),
			sterileTools: on('sterileTools'),
			minPriceMinor: hasPrice ? price.min * 100 : undefined,
			maxPriceMinor: price.max === null ? undefined : price.max * 100,
			maxDistanceKm: flags.has('near') ? 1 : undefined,
			...point,
		};
	}, [cityId, text, matching, category, titles, date, flags, languages, price, hasPrice, sort, point]);

	const locate = useCallback(async () => {
		const found = await askLocation();
		setLocationDenied(!found);
		if (found) setPoint(found);
		return found;
	}, []);

	const value = useMemo<Filters>(() => {
		const withPlace = async (change: () => void) => {
			if (point ?? (await locate())) change();
		};
		return {
			...choice,
			set,
			hasPrice,
			activeCount: flags.size + Number(date !== null) + Number(hasPrice) + Number(languages.length > 0),
			clearFilters: () => set({ date: null, price: ANY_PRICE, languages: [], flags: new Set() }),
			point,
			locate,
			locationDenied,
			query,
			toggle: (flag) => {
				const change = () =>
					setChoice((old) => {
						const next = new Set(old.flags);
						if (!next.delete(flag)) next.add(flag);
						return { ...old, flags: next };
					});
				if (flag === 'near' && !flags.has('near')) void withPlace(change);
				else change();
			},
			setSort: (next) =>
				next === 'distance' ? void withPlace(() => set({ sort: next })) : set({ sort: next }),
			reset: () => setChoice((old) => ({ ...NOTHING, sort: old.sort })),
		};
	}, [choice, set, hasPrice, point, locate, locationDenied, query, flags, date, languages]);
	return <FiltersContext value={value}>{children}</FiltersContext>;
}
