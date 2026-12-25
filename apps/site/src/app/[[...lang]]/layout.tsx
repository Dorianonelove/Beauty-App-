import cyrillic from '@fontsource-variable/onest/files/onest-cyrillic-wght-normal.woff2';
import latin from '@fontsource-variable/onest/files/onest-latin-wght-normal.woff2';
import '../globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { DEFAULT_LANGUAGE, isLanguage, LANGUAGES, type Language } from '../../i18n/languages';
import { LanguageProvider } from '../../i18n/useLanguage';
import { MOTION_SCRIPT } from '../../lib/motion';
import { REDIRECT_SCRIPT } from '../../lib/redirect';

type Props = { params: Promise<{ lang?: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
	return Object.keys(LANGUAGES).map((id) => ({ lang: id === DEFAULT_LANGUAGE ? [] : [id] }));
}

async function languageOf({ params }: Props): Promise<Language> {
	const code = (await params).lang?.[0];
	return isLanguage(code) ? code : DEFAULT_LANGUAGE;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
	return LANGUAGES[await languageOf(props)].messages.meta;
}

export const viewport: Viewport = { themeColor: '#f7f2ee', viewportFit: 'cover' };

export default async function Layout({ children, ...props }: Props & { children: ReactNode }) {
	const language = await languageOf(props);
	// Fetched together with the page, so the text is not laid out again when the font arrives.
	for (const font of language === 'en' ? [latin] : [latin, cyrillic]) {
		preload(font, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
	}
	return (
		// The script below adds a class before React starts, which React must not treat as a mismatch.
		<html lang={language} suppressHydrationWarning>
			<head>
				{language === DEFAULT_LANGUAGE && (
					<script dangerouslySetInnerHTML={{ __html: REDIRECT_SCRIPT }} />
				)}
				<script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} />
			</head>
			<body>
				<LanguageProvider language={language}>{children}</LanguageProvider>
			</body>
		</html>
	);
}
