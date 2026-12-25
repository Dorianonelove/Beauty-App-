'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import styles from './Faq.module.css';

const QUESTIONS = [
	['q1', 'a1'],
	['q2', 'a2'],
	['q3', 'a3'],
	['q4', 'a4'],
] as const;

export function Faq() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		() => {
			if (!motionAllowed()) return;
			gsap.from(root.current!.children, {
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
		<section className={`wrap ${styles.faq}`} id="faq" ref={root}>
			<h2>{t.faq}</h2>
			<div>
				{QUESTIONS.map(([question, answer]) => (
					<details key={question} name="faq">
						<summary>{t[question]}</summary>
						<p>{t[answer]}</p>
					</details>
				))}
			</div>
		</section>
	);
}
