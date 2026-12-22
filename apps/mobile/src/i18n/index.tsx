import type { LanguageCode } from '@beauty/contract';
import { getLocales } from 'expo-localization';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { storage } from '@/lib/storage';
import { createFormat, type Format } from './format';
import { guessLanguage, type Language, languageOf, LANGUAGES, type Message } from './languages';

export { addDays, capitalize, currencySymbol, dayOfMonth } from './format';
export { type Language, languageOf, LANGUAGES, type Message } from './languages';

const KEY = 'language';

interface I18n extends Format {
  language: Language;
  /** Translates a phrase; `{0}` in it becomes `value`. */
  t: (key: Message, value?: string | number) => string;
  /** For words from the server: ready names are translated, a master's own words stay as they are. */
  tr: (text: string) => string;
  /** Ready names whose translation contains the text, to search on the server. */
  matching: (text: string, among: readonly string[]) => string[];
  setLanguage: (code: LanguageCode) => void;
  /** False until the person has chosen a language on the first start. */
  chosen: boolean;
  confirmChoice: () => void;
  ready: boolean;
}

export function createI18n(
  language: Language,
): Pick<I18n, 'language' | 't' | 'tr' | 'matching' | keyof Format> {
  const tr = (text: string) => (language.messages as Record<string, string>)[text] ?? text;
  const t = (key: Message, value?: string | number) =>
    value === undefined ? tr(key) : tr(key).replace('{0}', () => String(value));
  return {
    language,
    t,
    tr,
    matching: (text, among) => {
      const needle = text.trim().toLowerCase();
      return needle ? among.filter((name) => tr(name).toLowerCase().includes(needle)) : [];
    },
    ...createFormat(language, t),
  };
}

const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('I18nProvider is missing');
  return value;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useState<LanguageCode>(() => guessLanguage(getLocales().map((l) => l.languageTag)));
  const [chosen, setChosen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    storage
      .get(KEY)
      .then((saved) => {
        const known = LANGUAGES.find((l) => l.code === saved);
        if (!known) return;
        setCode(known.code);
        setChosen(true);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const { locale, rtl } = languageOf(code);
    document.documentElement.lang = locale.split('-u-')[0]!;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [code]);

  const base = useMemo(() => createI18n(languageOf(code)), [code]);
  const value = useMemo<I18n>(
    () => ({
      ...base,
      chosen,
      ready,
      setLanguage: (next) => {
        setCode(next);
        if (chosen) void storage.set(KEY, next).catch(() => undefined);
      },
      confirmChoice: () => {
        setChosen(true);
        void storage.set(KEY, code).catch(() => undefined);
      },
    }),
    [base, chosen, code, ready],
  );
  return <I18nContext value={value}>{children}</I18nContext>;
}
