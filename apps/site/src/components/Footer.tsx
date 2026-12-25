'use client';

import { useLanguage } from '../i18n/useLanguage';
import { LINKS } from '../lib/links';
import styles from './Footer.module.css';
import { Logo } from './Logo';

const DOCUMENTS = [
	['privacy', 'privacy'],
	['terms', 'terms'],
	['deleteAccount', 'del'],
] as const;

export function Footer() {
	const { t } = useLanguage();
	return (
		<footer className={styles.footer}>
			<div className={`wrap ${styles.inner}`}>
				<Logo className={styles.logo} />
				{DOCUMENTS.map(([link, label]) =>
					LINKS[link] ? (
						<a key={link} href={LINKS[link]}>
							{t[label]}
						</a>
					) : null,
				)}
				<span>© 2026 Belora</span>
				<small>{t.note}</small>
			</div>
		</footer>
	);
}
