import en from './en.json';
import ru from './ru.json';
import uk from './uk.json';

export type Messages = typeof uk;

/** To add a language: put its JSON next to these, then list it here and draw its flag in `Flag.tsx`. */
export const LANGUAGES = {
	uk: { name: 'Українська', messages: uk },
	ru: { name: 'Русский', messages: ru },
	en: { name: 'English', messages: en },
} satisfies Record<string, { name: string; messages: Messages }>;

export type Language = keyof typeof LANGUAGES;

/** Served at `/`; every other language has its own page at `/<code>/`. */
export const DEFAULT_LANGUAGE: Language = 'uk';

export const languagePath = (language: Language) => (language === DEFAULT_LANGUAGE ? '/' : `/${language}/`);

export const isLanguage = (value: string | null | undefined): value is Language =>
	!!value && value in LANGUAGES;
