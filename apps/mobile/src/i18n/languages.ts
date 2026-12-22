import { type LanguageCode } from '@beauty/contract';
import ru from './messages/ru.json';
import en from './messages/en.json';
import uk from './messages/uk.json';
import de from './messages/de.json';
import me from './messages/me.json';
import sr from './messages/sr.json';
import hr from './messages/hr.json';
import sq from './messages/sq.json';
import ro from './messages/ro.json';
import bg from './messages/bg.json';
import zh from './messages/zh.json';
import hi from './messages/hi.json';
import hu from './messages/hu.json';
import sl from './messages/sl.json';
import sk from './messages/sk.json';
import pl from './messages/pl.json';
import el from './messages/el.json';
import fr from './messages/fr.json';
import it from './messages/it.json';
import es from './messages/es.json';
import tr from './messages/tr.json';
import pt from './messages/pt.json';
import ar from './messages/ar.json';
import bn from './messages/bn.json';
import ur from './messages/ur.json';
import id_ from './messages/id.json';
import ja from './messages/ja.json';
import ko from './messages/ko.json';
import vi from './messages/vi.json';
import fa from './messages/fa.json';
import nl from './messages/nl.json';
import cs from './messages/cs.json';
import bs from './messages/bs.json';
import mk from './messages/mk.json';
import kk from './messages/kk.json';
import uz from './messages/uz.json';

/** Every phrase of the interface. The Russian text itself is the key, like in gettext. */
export type Message = keyof typeof ru;
export type Messages = Record<Message, string>;

export interface Language {
  code: LanguageCode;
  /** The name in the language itself. */
  name: string;
  /** For dates and numbers. */
  locale: string;
  /** Other names people may type to find it. */
  search: string;
  messages: Messages;
  rtl?: true;
}

/** In the order of the language screen. */
export const LANGUAGES: Language[] = [
  { code: 'ru', name: 'Русский', locale: 'ru-RU', search: 'русский russian', messages: ru },
  { code: 'en', name: 'English', locale: 'en-GB', search: 'английский english', messages: en },
  { code: 'uk', name: 'Українська', locale: 'uk-UA', search: 'украинский ukrainian', messages: uk },
  { code: 'de', name: 'Deutsch', locale: 'de-DE', search: 'немецкий german', messages: de },
  { code: 'me', name: 'Crnogorski', locale: 'sr-Latn-ME', search: 'черногорский montenegrin', messages: me },
  { code: 'sr', name: 'Srpski', locale: 'sr-Latn-RS', search: 'сербский serbian српски', messages: sr },
  { code: 'hr', name: 'Hrvatski', locale: 'hr-HR', search: 'хорватский croatian', messages: hr },
  { code: 'sq', name: 'Shqip', locale: 'sq-AL', search: 'албанский albanian', messages: sq },
  {
    code: 'ro',
    name: 'Română',
    locale: 'ro-RO',
    search: 'румынский молдавский romanian moldovan',
    messages: ro,
  },
  { code: 'bg', name: 'Български', locale: 'bg-BG', search: 'болгарский bulgarian', messages: bg },
  { code: 'zh', name: '中文', locale: 'zh-CN', search: 'китайский chinese', messages: zh },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN', search: 'хинди индийский hindi indian', messages: hi },
  { code: 'hu', name: 'Magyar', locale: 'hu-HU', search: 'венгерский hungarian', messages: hu },
  { code: 'sl', name: 'Slovenščina', locale: 'sl-SI', search: 'словенский slovenian', messages: sl },
  { code: 'sk', name: 'Slovenčina', locale: 'sk-SK', search: 'словацкий slovak', messages: sk },
  { code: 'pl', name: 'Polski', locale: 'pl-PL', search: 'польский polish', messages: pl },
  { code: 'el', name: 'Ελληνικά', locale: 'el-GR', search: 'греческий greek', messages: el },
  { code: 'fr', name: 'Français', locale: 'fr-FR', search: 'французский french', messages: fr },
  { code: 'it', name: 'Italiano', locale: 'it-IT', search: 'итальянский italian', messages: it },
  { code: 'es', name: 'Español', locale: 'es-ES', search: 'испанский spanish', messages: es },
  { code: 'tr', name: 'Türkçe', locale: 'tr-TR', search: 'турецкий turkish', messages: tr },
  { code: 'pt', name: 'Português', locale: 'pt-PT', search: 'португальский portuguese', messages: pt },
  {
    code: 'ar',
    name: 'العربية',
    locale: 'ar-u-nu-latn-ca-gregory',
    search: 'арабский arabic',
    messages: ar,
    rtl: true,
  },
  { code: 'bn', name: 'বাংলা', locale: 'bn-u-nu-latn', search: 'бенгальский bengali', messages: bn },
  { code: 'ur', name: 'اردو', locale: 'ur-u-nu-latn', search: 'урду urdu', messages: ur, rtl: true },
  {
    code: 'id',
    name: 'Bahasa Indonesia',
    locale: 'id-ID',
    search: 'индонезийский indonesian',
    messages: id_,
  },
  { code: 'ja', name: '日本語', locale: 'ja-JP', search: 'японский japanese', messages: ja },
  { code: 'ko', name: '한국어', locale: 'ko-KR', search: 'корейский korean', messages: ko },
  { code: 'vi', name: 'Tiếng Việt', locale: 'vi-VN', search: 'вьетнамский vietnamese', messages: vi },
  {
    code: 'fa',
    name: 'فارسی',
    locale: 'fa-u-nu-latn-ca-gregory',
    search: 'персидский фарси persian farsi',
    messages: fa,
    rtl: true,
  },
  {
    code: 'nl',
    name: 'Nederlands',
    locale: 'nl-NL',
    search: 'нидерландский голландский dutch',
    messages: nl,
  },
  { code: 'cs', name: 'Čeština', locale: 'cs-CZ', search: 'чешский czech', messages: cs },
  { code: 'bs', name: 'Bosanski', locale: 'sr-Latn-BA', search: 'боснийский bosnian', messages: bs },
  { code: 'mk', name: 'Македонски', locale: 'mk-MK', search: 'македонский macedonian', messages: mk },
  { code: 'kk', name: 'Қазақша', locale: 'kk-KZ', search: 'казахский kazakh', messages: kk },
  { code: 'uz', name: 'Oʻzbekcha', locale: 'uz-Latn-UZ', search: 'узбекский uzbek', messages: uz },
];
const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));
export const languageOf = (code: LanguageCode): Language => byCode.get(code)!;

/** The first of the phone's languages that the app speaks, otherwise English. */
export function guessLanguage(tags: readonly string[]): LanguageCode {
  for (const tag of tags) {
    const lower = tag.toLowerCase();
    // Montenegrin has its own code only on some phones; others call it Serbian of Montenegro.
    if (lower.startsWith('cnr') || /^sr\b.*-me\b/.test(lower)) return 'me';
    const base = lower.split('-')[0] === 'in' ? 'id' : lower.split('-')[0];
    const known = LANGUAGES.find((l) => l.code === base && l.code !== 'me');
    if (known) return known.code;
  }
  return 'en';
}
