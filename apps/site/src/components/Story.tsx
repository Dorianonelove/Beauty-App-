'use client';

import { useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, ScrollTrigger, useGSAP } from '../lib/motion';
import { Phone, Screenshot } from './Phone';
import styles from './Story.module.css';

const STEPS = [
	{ screen: 'home', title: 's1', text: 's1t' },
	{ screen: 'profile', title: 's2', text: 's2t' },
	{ screen: 'book', title: 's3', text: 's3t' },
	{ screen: 'chat', title: 's4', text: 's4t' },
] as const;

const clamp = gsap.utils.clamp(0, 1);

export function Story() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);
	const [active, setActive] = useState(0);

	useGSAP(
		() => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			const screens = q(`.${styles.stage} img`) as HTMLElement[];
			const fills = q(`.${styles.dots} i`) as HTMLElement[];
			const phone = q(`.${styles.stagePhone}`);

			const show = (progress: number) => {
				const at = progress * (STEPS.length - 1);
				setActive(Math.round(at));
				screens.forEach((image, i) => {
					// Each screen wipes in during the middle of the way between two steps.
					const shown = i === 0 ? 1 : clamp((at - (i - 1) - 0.25) * 2);
					image.style.clipPath = `inset(${(1 - shown) * 100}% 0 0 0)`;
				});
				fills.forEach((fill, i) =>
					fill.style.setProperty('--fill', String(clamp(progress * fills.length - i))),
				);
				const swing = Math.sin((at % 1) * Math.PI);
				const side = Math.floor(at) % 2 ? 1 : -1;
				gsap.set(phone, {
					rotationY: swing * side * 24,
					rotationZ: swing * side * -3,
					scale: 1 - swing * 0.05,
				});
			};

			// The dark section grows from a rounded card to the full width.
			gsap.fromTo(
				root.current,
				{ clipPath: 'inset(0% 6% 0% 6% round 48px)' },
				{
					clipPath: 'inset(0% 0% 0% 0% round 0px)',
					ease: 'none',
					scrollTrigger: { trigger: root.current, start: 'top 90%', end: 'top top', scrub: true },
				},
			);
			const timeline = gsap.to(
				{},
				{
					duration: 1,
					ease: 'none',
					onUpdate() {
						show(timeline.progress());
					},
				},
			);
			ScrollTrigger.create({
				trigger: q(`.${styles.inner}`)[0],
				start: 'top top',
				end: () => `+=${innerHeight * 3}`,
				pin: true,
				scrub: 0.4,
				// Never rest halfway between two screens.
				snap: {
					snapTo: 1 / (STEPS.length - 1),
					duration: { min: 0.2, max: 0.6 },
					delay: 0.1,
					// One flick must not fly past the steps in between.
					inertia: false,
				},
				animation: timeline,
				invalidateOnRefresh: true,
			});
			show(0);
		},
		{ scope: root },
	);

	return (
		<section className={styles.story} id="how" ref={root}>
			<div className={`wrap ${styles.inner}`}>
				<h2 className={styles.heading}>{t.how}</h2>
				<ol className={styles.steps}>
					{STEPS.map((step, i) => (
						<li key={step.screen} className={i === active ? styles.on : undefined}>
							<div>
								<h3>{t[step.title]}</h3>
								<p>{t[step.text]}</p>
							</div>
							{/* Shown only without animations, when there is no pinned phone. */}
							<Phone className={styles.inlinePhone}>
								<Screenshot name={step.screen} alt={t[step.title]} lazy />
							</Phone>
						</li>
					))}
				</ol>
				<div className={styles.stage} aria-hidden="true">
					<Phone className={styles.stagePhone}>
						{STEPS.map((step) => (
							<Screenshot key={step.screen} name={step.screen} />
						))}
					</Phone>
				</div>
				<ul className={styles.dots} aria-hidden="true">
					{STEPS.map((step) => (
						<li key={step.screen}>
							<i />
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
