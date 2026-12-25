'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import styles from './Hero.module.css';
import { Phone, Screenshot } from './Phone';
import { StoreButtons } from './StoreButtons';

export function Hero() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		(_, contextSafe) => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			const [left, middle, right] = q(`.${styles.phone}`);
			const line = q(`.${styles.mark} path`)[0] as unknown as SVGPathElement;
			const length = line.getTotalLength();

			// Everything is hidden by CSS until its starting position is set.
			gsap.set(q('[data-intro]'), { visibility: 'visible', animation: 'none' });
			gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
			gsap.timeline({ defaults: { ease: 'expo.out' } })
				.from(q(`.${styles.row} > span`), { yPercent: 115, duration: 1.3, stagger: 0.12 })
				.to(line, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, 0.8)
				.from(
					q(`.${styles.lead}, .${styles.stores}`),
					{ y: 24, opacity: 0, duration: 1, stagger: 0.12 },
					0.4,
				)
				.from(middle!, { y: '45vh', rotationX: 35, duration: 1.6 }, 0.1)
				.from(left!, { x: 140, y: '55vh', rotation: 12, duration: 1.7 }, 0.3)
				.from(right!, { x: -140, y: '55vh', rotation: -12, duration: 1.7 }, 0.4);

			// The fan opens as the page scrolls. Values are relative to the CSS positions.
			const scroll = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.6 };
			gsap.timeline({ scrollTrigger: scroll, defaults: { ease: 'none' } })
				.to(middle!, { yPercent: '-=10', scale: 1.06 }, 0)
				.to(left!, { xPercent: '-=28', yPercent: '+=8', rotationY: 28 }, 0)
				.to(right!, { xPercent: '+=28', yPercent: '-=18', rotationY: -28 }, 0);

			if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
			const tiltX = gsap.quickTo(q(`.${styles.fan}`), 'rotationX', { duration: 0.8 });
			const tiltY = gsap.quickTo(q(`.${styles.fan}`), 'rotationY', { duration: 0.8 });
			const move = contextSafe!((e: PointerEvent) => {
				tiltY((e.clientX / innerWidth - 0.5) * 12);
				tiltX((0.5 - e.clientY / innerHeight) * 8);
			}) as EventListener;
			const node = root.current!;
			node.addEventListener('pointermove', move);
			return () => node.removeEventListener('pointermove', move);
		},
		{ scope: root },
	);

	return (
		<section className={`wrap ${styles.hero}`} ref={root}>
			<div>
				<h1 className={styles.title} data-intro>
					<span className={styles.row}>
						<span>{t.h1a}</span>
					</span>
					<span className={styles.row}>
						<span>
							<span className={styles.mark}>
								{t.h1b}
								<svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
									<path d="M4 14C70 5 190 2 296 9" />
								</svg>
							</span>
						</span>
					</span>
				</h1>
				<p className={styles.lead} data-intro>
					{t.lead}
				</p>
				<div data-intro className={styles.stores}>
					<StoreButtons />
				</div>
			</div>
			<div className={styles.fan} aria-hidden="true" data-intro>
				{['profile', 'home', 'book'].map((name) => (
					<Phone key={name} className={styles.phone}>
						<Screenshot name={name} />
					</Phone>
				))}
			</div>
		</section>
	);
}
