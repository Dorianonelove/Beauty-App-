'use client';

import { useLanguage } from '../i18n/useLanguage';
import { LINKS } from '../lib/links';
import { Logo } from './Logo';

const DOCUMENTS = [
	['privacy', 'privacy'],
	['terms', 'terms'],
	['deleteAccount', 'del'],
] as const;

export function Footer() {
	const { t } = useLanguage();
	return (
		<footer className="border-t border-line pt-10 pb-14 text-sm text-soft">
			<div className="wrap flex flex-wrap items-center gap-x-7 gap-y-4">
				<Logo className="mr-auto text-ink" />
				{DOCUMENTS.map(([link, label]) =>
					LINKS[link] ? (
						<a key={link} href={LINKS[link]}>
							{t[label]}
						</a>
					) : null,
				)}
				<span>© 2026 Belora</span>
				<small className="w-full text-[13px]">{t.note}</small>
			</div>
		</footer>
	);
}
