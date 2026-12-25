'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import styles from './Masters.module.css';
import { Phone, Screenshot } from './Phone';

const POINTS = ['p1', 'p2', 'p3', 'p4'] as const;

export function Masters() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		() => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			gsap.from(q(`.${styles.phone}`), {
				y: 120,
				rotation: -14,
				ease: 'none',
				scrollTrigger: { trigger: root.current, start: 'top 90%', end: 'center center', scrub: 0.6 },
			});
			gsap.from(q(`.${styles.text} > *`), {
				y: 40,
				opacity: 0,
				duration: 0.9,
				ease: 'expo.out',
				stagger: 0.1,
				scrollTrigger: { trigger: root.current, start: 'top 70%' },
			});
		},
		{ scope: root },
	);

	return (
		<section className={`wrap ${styles.masters}`} id="masters" ref={root}>
			<Phone className={styles.phone}>
				<Screenshot name="cabinet" alt={t.cabinetAlt} lazy />
			</Phone>
			<div className={styles.text}>
				<h2>{t.pro}</h2>
				<p>{t.prot}</p>
				<ul>
					{POINTS.map((point) => (
						<li key={point}>
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="m5 12 5 5 9-10" />
							</svg>
							{t[point]}
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
