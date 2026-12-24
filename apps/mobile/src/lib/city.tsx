import type { City } from '@beauty/contract';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { storage } from './storage';

const KEY = 'city';

interface CityState {
	/** Null until the person has chosen one on the first start. */
	city: City | null;
	ready: boolean;
	choose: (city: City) => void;
}

const CityContext = createContext<CityState | null>(null);

export function useCity(): CityState {
	const value = useContext(CityContext);
	if (!value) throw new Error('CityProvider is missing');
	return value;
}

export function CityProvider({ children }: { children: ReactNode }) {
	const [city, setCity] = useState<City | null>(null);
	const [ready, setReady] = useState(false);

	useEffect(() => {
		storage
			.get(KEY)
			.then((saved) => saved && setCity(JSON.parse(saved) as City))
			.catch(() => undefined)
			.finally(() => setReady(true));
	}, []);

	const choose = useCallback((next: City) => {
		setCity(next);
		void storage.set(KEY, JSON.stringify(next)).catch(() => undefined);
	}, []);

	const value = useMemo(() => ({ city, ready, choose }), [city, ready, choose]);
	return <CityContext value={value}>{children}</CityContext>;
}
