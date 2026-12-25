'use client';

import { useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { motionAllowed, ScrollTrigger, useGSAP } from '../lib/motion';
import styles from './Statement.module.css';

export function Statement() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);
	const [read, setRead] = useState(0);
	const words = t.statement.split(' ');

	// Words light up one by one as they are scrolled past.
	useGSAP(
		() => {
			if (!motionAllowed()) return;
			const update = (self: ScrollTrigger) => setRead(self.progress);
			ScrollTrigger.create({
				trigger: root.current,
				start: 'top 75%',
				end: 'bottom 50%',
				onUpdate: update,
				onRefresh: update,
			});
		},
		{ scope: root },
	);

	return (
		<section className={`wrap ${styles.statement}`} ref={root}>
			<p>
				{words.map((word, i) => (
					<span key={`${i}-${word}`} className={i < read * words.length ? styles.lit : styles.word}>
						{word}{' '}
					</span>
				))}
			</p>
		</section>
	);
}
