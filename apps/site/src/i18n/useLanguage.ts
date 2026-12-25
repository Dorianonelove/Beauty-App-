'use client';

import { useSyncExternalStore } from 'react';
import { isLanguage, LANGUAGES, type Language } from './languages';

const listeners = new Set<() => void>();
let chosen: Language | undefined;

function current(): Language {
	if (chosen) return chosen;
	try {
		const saved = localStorage.getItem('lang');
		if (isLanguage(saved)) return saved;
	} catch {
		// Storage can be blocked; the device language still works.
	}
	return navigator.languages.map((l) => l.slice(0, 2)).find(isLanguage) ?? 'en';
}

export function setLanguage(language: Language) {
	chosen = language;
	try {
		localStorage.setItem('lang', language);
	} catch {
		// The choice then lasts until the page is closed.
	}
	listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
	listeners.add(notify);
	return () => void listeners.delete(notify);
};

/** The server renders Ukrainian; the browser switches to the visitor's language right after. */
export function useLanguage() {
	const language = useSyncExternalStore(subscribe, current, (): Language => 'uk');
	return { language, t: LANGUAGES[language].messages };
}
