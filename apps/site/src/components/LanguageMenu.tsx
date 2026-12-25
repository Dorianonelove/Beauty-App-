'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { LANGUAGES, type Language } from '../i18n/languages';
import { setLanguage, useLanguage } from '../i18n/useLanguage';
import { ScrollTrigger } from '../lib/motion';
import { Flag } from './Flag';
import styles from './LanguageMenu.module.css';

const IDS = Object.keys(LANGUAGES) as Language[];

export function LanguageMenu() {
	const { language, t } = useLanguage();
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const button = useRef<HTMLButtonElement>(null);
	const items = () => [...(root.current?.querySelectorAll<HTMLButtonElement>('[role^=menuitem]') ?? [])];

	useEffect(() => {
		document.documentElement.lang = language;
		// New texts change the height of the page, so scroll positions are measured again.
		ScrollTrigger.refresh();
	}, [language]);

	useEffect(() => {
		if (!open) return;
		const timer = setTimeout(() => items()[IDS.indexOf(language)]?.focus(), 30);
		const outside = (e: PointerEvent) => {
			if (!root.current?.contains(e.target as Node)) setOpen(false);
		};
		addEventListener('pointerdown', outside);
		return () => {
			clearTimeout(timer);
			removeEventListener('pointerdown', outside);
		};
	}, [open, language]);

	const close = () => {
		setOpen(false);
		button.current?.focus();
	};

	const onKeyDown = (e: KeyboardEvent) => {
		if (e.key === 'Escape') close();
		const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!step || !open) return;
		e.preventDefault();
		const list = items();
		const at = list.indexOf(document.activeElement as HTMLButtonElement);
		list[(at + step + list.length) % list.length]?.focus();
	};

	return (
		<div
			className={styles.menu}
			ref={root}
			onKeyDown={onKeyDown}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
			}}
		>
			<button
				ref={button}
				type="button"
				className={styles.button}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label={`${t.language}: ${LANGUAGES[language].name}`}
				onClick={() => setOpen(!open)}
			>
				<Flag language={language} className={styles.flag} />
				<svg className={styles.chevron} viewBox="0 0 24 24" aria-hidden="true">
					<path d="m6 9 6 6 6-6" />
				</svg>
			</button>
			<ul className={styles.list} role="menu" data-open={open}>
				{IDS.map((id) => (
					<li key={id} role="none">
						<button
							type="button"
							role="menuitemradio"
							aria-checked={id === language}
							lang={id}
							onClick={() => {
								setLanguage(id);
								close();
							}}
						>
							<span>
								<Flag language={id} className={styles.flag} />
								{LANGUAGES[id].name}
							</span>
							<svg className={styles.check} viewBox="0 0 24 24" aria-hidden="true">
								<path d="m5 12 5 5 9-10" />
							</svg>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
