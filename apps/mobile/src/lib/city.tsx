import { city as citySchema, type City } from '@beauty/contract';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '@/api/client';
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

/** The city in the language of the app, where its name is known in it. */
export const cityLabel = (city: Pick<City, 'name' | 'names'>, language: string): string =>
	city.names[language] ?? city.name;

/** What an older version of the app saved may lack fields, or be damaged. */
function readSaved(text: string | null): City | null {
	if (!text) return null;
	try {
		const parsed = citySchema.safeParse({ names: {}, ...(JSON.parse(text) as object) });
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

export function CityProvider({ children }: { children: ReactNode }) {
	const [city, setCity] = useState<City | null>(null);
	const [ready, setReady] = useState(false);

	const choose = useCallback((next: City) => {
		setCity(next);
		void storage.set(KEY, JSON.stringify(next)).catch(() => undefined);
	}, []);

	useEffect(() => {
		storage
			.get(KEY)
			.then((text) => {
				const saved = readSaved(text);
				if (!saved) return;
				setCity(saved);
				// Not waited for: the app must open without a connection too.
				api.get<City>(`/cities/${saved.id}`).then(
					(fresh) => setCity((now) => (now?.id === fresh.id ? { ...fresh, name: now.name } : now)),
					(error: unknown) => {
						// The server no longer knows it: ask again.
						if (error instanceof ApiError && error.code === 'not_found') {
							setCity((now) => (now?.id === saved.id ? null : now));
						}
					},
				);
			})
			.catch(() => undefined)
			.finally(() => setReady(true));
	}, []);

	const value = useMemo(() => ({ city, ready, choose }), [city, ready, choose]);
	return <CityContext value={value}>{children}</CityContext>;
}
