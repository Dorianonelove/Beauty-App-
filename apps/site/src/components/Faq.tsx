'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';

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
		<section
			className="wrap grid gap-5 pt-2 pb-22 md:grid-cols-[1fr_1.4fr] md:gap-12"
			id="faq"
			ref={root}
		>
			<h2 className="text-[clamp(34px,5vw,62px)] font-bold">{t.faq}</h2>
			<div>
				{QUESTIONS.map(([question, answer]) => (
					<details
						key={question}
						name="faq"
						className="group border-b border-line details-content:h-0 details-content:overflow-clip details-content:transition-[height,content-visibility] details-content:transition-discrete details-content:duration-300 open:details-content:h-auto"
					>
						<summary className="flex min-h-19 cursor-pointer list-none items-center justify-between gap-4 text-xl font-semibold [&::-webkit-details-marker]:hidden">
							{t[question]}
							<span
								className="text-3xl font-light transition-[rotate] duration-300 group-open:rotate-45"
								aria-hidden="true"
							>
								+
							</span>
						</summary>
						<p className="max-w-[560px] pb-6 text-soft">{t[answer]}</p>
					</details>
				))}
			</div>
		</section>
	);
}
