'use client';

import { useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { motionAllowed, ScrollTrigger, useGSAP } from '../lib/motion';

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
		<section className="wrap py-[clamp(56px,9vh,104px)]" ref={root}>
			<p className="max-w-[1000px] text-[clamp(30px,4.6vw,58px)] leading-[1.18] font-semibold tracking-[-0.03em]">
				{words.map((word, i) => (
					<span
						key={`${i}-${word}`}
						className={`transition-opacity ${i < read * words.length ? '' : 'anim:opacity-15'}`}
					>
						{word}{' '}
					</span>
				))}
			</p>
		</section>
	);
}
