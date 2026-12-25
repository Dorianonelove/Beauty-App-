'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { motionAllowed } from '../lib/motion';
import { LanguageMenu } from './LanguageMenu';
import { Logo } from './Logo';

export function Header() {
	const { t } = useLanguage();
	const [solid, setSolid] = useState(false);
	const [away, setAway] = useState(false);
	const last = useRef(0);

	useEffect(() => {
		const onScroll = () => {
			// The header hides while reading down, and never covers the pinned section.
			const story = document.getElementById('how')?.getBoundingClientRect();
			const pinned = motionAllowed() && !!story && story.top < 72 && story.bottom > 72;
			const reading = scrollY > last.current && scrollY > 400;
			last.current = scrollY;
			setSolid(scrollY > 10);
			setAway(pinned || reading);
		};
		onScroll();
		addEventListener('scroll', onScroll, { passive: true });
		return () => removeEventListener('scroll', onScroll);
	}, []);

	return (
		<>
			<a
				className="sr-only rounded-lg bg-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5"
				href="#main"
			>
				{t.skip}
			</a>
			<header
				className={`fixed inset-x-0 top-0 z-30 transition-[translate,background-color,box-shadow] duration-300 ${
					solid ? 'bg-paper/85 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md' : ''
				} ${away ? '-translate-y-full focus-within:translate-y-0' : ''}`}
			>
				<div className="wrap flex h-[72px] items-center justify-between gap-8">
					<Logo />
					<nav className="ml-auto hidden gap-7 text-[15px] font-medium md:flex">
						{(
							[
								['how', t.navHow],
								['masters', t.navMasters],
								['faq', t.navFaq],
							] as const
						).map(([id, label]) => (
							<a
								key={id}
								href={`#${id}`}
								className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0_2px] bg-bottom-left bg-no-repeat py-2 transition-[background-size] duration-300 hover:bg-[length:100%_2px]"
							>
								{label}
							</a>
						))}
					</nav>
					<LanguageMenu />
				</div>
			</header>
		</>
	);
}
