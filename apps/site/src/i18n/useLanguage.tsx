'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from './languages';

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE);

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
	return <LanguageContext value={language}>{children}</LanguageContext>;
}

/** The language of the page that is open. */
export function useLanguage() {
	const language = useContext(LanguageContext);
	return { language, t: LANGUAGES[language].messages };
}

export function rememberLanguage(language: Language) {
	try {
		localStorage.setItem('lang', language);
	} catch {
		// The visitor then lands on the device language next time.
	}
}
