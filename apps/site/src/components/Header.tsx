'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { motionAllowed } from '../lib/motion';
import styles from './Header.module.css';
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
			<a className={styles.skip} href="#main">
				{t.skip}
			</a>
			<header className={`${styles.header} ${solid ? styles.solid : ''} ${away ? styles.away : ''}`}>
				<div className={`wrap ${styles.bar}`}>
					<Logo />
					<nav className={styles.nav}>
						<a href="#how">{t.navHow}</a>
						<a href="#masters">{t.navMasters}</a>
						<a href="#faq">{t.navFaq}</a>
					</nav>
					<LanguageMenu />
				</div>
			</header>
		</>
	);
}
