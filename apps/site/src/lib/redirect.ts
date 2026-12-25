import { DEFAULT_LANGUAGE, LANGUAGES } from '../i18n/languages';

/**
 * Runs in the head of the main page, before anything is shown: sends the visitor to the page in the
 * language they chose earlier, or in the language of their device.
 */
export const REDIRECT_SCRIPT = `(function () {
	var known = ${JSON.stringify(Object.keys(LANGUAGES))};
	try { var saved = localStorage.getItem('lang') } catch (e) {}
	var device = navigator.languages.map(function (l) { return l.slice(0, 2) });
	var code = [saved].concat(device).filter(function (l) { return known.indexOf(l) >= 0 })[0] || 'en';
	if (code !== '${DEFAULT_LANGUAGE}') location.replace(code + '/' + location.hash);
})()`;
