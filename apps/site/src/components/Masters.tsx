'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import { Phone, Screenshot } from './Phone';

const POINTS = ['p1', 'p2', 'p3', 'p4'] as const;

export function Masters() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		() => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			gsap.from(q('[data-phone]'), {
				y: 120,
				rotation: -14,
				ease: 'none',
				scrollTrigger: { trigger: root.current, start: 'top 90%', end: 'center center', scrub: 0.6 },
			});
			gsap.from(q('[data-text] > *'), {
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
		<section
			className="wrap grid items-center gap-12 py-[clamp(64px,10vh,112px)] md:grid-cols-2"
			id="masters"
			ref={root}
		>
			<Phone className="w-[min(320px,82%)] -rotate-4 justify-self-center">
				<Screenshot name="cabinet" alt={t.cabinetAlt} lazy />
			</Phone>
			<div data-text>
				<h2 className="text-[clamp(34px,5vw,62px)] font-bold">{t.pro}</h2>
				<p className="mt-5 text-[19px] text-soft">{t.prot}</p>
				<ul className="mt-8">
					{POINTS.map((point) => (
						<li key={point} className="flex gap-3.5 border-t border-line py-3.5 font-medium">
							<svg
								className="mt-0.5 size-5.5 flex-none fill-none stroke-berry stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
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
