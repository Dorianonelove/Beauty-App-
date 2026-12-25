'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { LANGUAGES, type Language } from '../i18n/languages';
import { setLanguage, useLanguage } from '../i18n/useLanguage';
import { ScrollTrigger } from '../lib/motion';
import { Flag } from './Flag';

const IDS = Object.keys(LANGUAGES) as Language[];
const FLAG = 'size-6 rounded-full ring-1 ring-ink/15';
const STROKE = 'fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]';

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
			className="relative"
			ref={root}
			onKeyDown={onKeyDown}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
			}}
		>
			<button
				ref={button}
				type="button"
				className="group flex h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5"
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label={`${t.language}: ${LANGUAGES[language].name}`}
				onClick={() => setOpen(!open)}
			>
				<Flag language={language} className={FLAG} />
				<svg
					className={`size-3.5 transition-[rotate] duration-200 group-aria-expanded:rotate-180 ${STROKE}`}
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path d="m6 9 6 6 6-6" />
				</svg>
			</button>
			<ul
				className="absolute top-full right-0 mt-2 min-w-50 origin-top-right rounded-2xl border border-line bg-white p-1.5 shadow-[0_20px_50px_rgb(39_16_29/0.16)] transition-[opacity,scale,visibility] duration-200 data-[open=false]:invisible data-[open=false]:scale-95 data-[open=false]:opacity-0"
				role="menu"
				data-open={open}
			>
				{IDS.map((id) => (
					<li key={id} role="none">
						<button
							type="button"
							role="menuitemradio"
							className="group flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-[15px] font-medium hover:bg-blush focus-visible:bg-blush"
							aria-checked={id === language}
							lang={id}
							onClick={() => {
								setLanguage(id);
								close();
							}}
						>
							<span className="flex items-center gap-3">
								<Flag language={id} className={FLAG} />
								{LANGUAGES[id].name}
							</span>
							<svg
								className={`size-4.5 opacity-0 group-aria-checked:opacity-100 ${STROKE}`}
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path d="m5 12 5 5 9-10" />
							</svg>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
