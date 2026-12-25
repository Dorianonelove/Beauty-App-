'use client';

import { useRef, useState } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, ScrollTrigger, useGSAP } from '../lib/motion';
import { Phone, Screenshot } from './Phone';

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
			const screens = q('[data-stage] img') as HTMLElement[];
			const fills = q('[data-fill]') as HTMLElement[];
			const phone = q('[data-stage] [data-phone]');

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
				trigger: q('[data-pin]')[0],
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
		<section className="bg-plum text-white" id="how" ref={root}>
			{/* Without animations this is a plain list; with them it is one pinned screen. */}
			<div
				data-pin
				className="wrap py-25 anim:grid anim:h-svh anim:grid-rows-[auto_minmax(0,1fr)_auto_auto] anim:gap-y-4 anim:py-5 anim:text-center anim:md:grid-cols-2 anim:md:grid-rows-[1fr_auto_auto_auto_1fr] anim:md:gap-x-10 anim:md:gap-y-0 anim:md:py-10 anim:md:text-left"
			>
				<h2 className="text-[clamp(34px,5vw,62px)] font-bold anim:row-start-1 anim:text-[clamp(20px,2vw,26px)] anim:text-mist anim:md:col-start-1 anim:md:row-start-2 anim:md:mb-10">
					{t.how}
				</h2>
				<ol className="mt-14 grid gap-20 anim:row-start-3 anim:mt-0 anim:gap-0 anim:md:col-start-1">
					{STEPS.map((step, i) => (
						<li
							key={step.screen}
							className={`grid items-center gap-10 md:grid-cols-2 anim:block anim:transition-[opacity,translate] anim:duration-500 anim:[grid-area:1/1] ${
								i === active ? '' : 'anim:translate-y-8 anim:opacity-0'
							}`}
						>
							<div>
								<h3 className="text-[clamp(30px,4vw,48px)] font-bold anim:text-[26px] anim:md:text-[clamp(30px,4vw,48px)]">
									{t[step.title]}
								</h3>
								<p className="mt-4 max-w-[420px] text-lg text-mist anim:mx-auto anim:mt-2 anim:text-base anim:md:mx-0 anim:md:mt-4 anim:md:text-lg">
									{t[step.text]}
								</p>
							</div>
							<Phone className="w-[min(300px,100%)] justify-self-center anim:hidden">
								<Screenshot name={step.screen} alt={t[step.title]} lazy />
							</Phone>
						</li>
					))}
				</ol>
				<div
					data-stage
					className="hidden min-h-0 items-center justify-center perspective-[1600px] anim:row-start-2 anim:flex anim:md:col-start-2 anim:md:row-span-full anim:md:row-start-1"
					aria-hidden="true"
				>
					<Phone className="h-[min(100%,720px)]">
						{STEPS.map((step) => (
							<Screenshot key={step.screen} name={step.screen} lazy />
						))}
					</Phone>
				</div>
				<ul
					className="hidden justify-center gap-2 anim:row-start-4 anim:flex anim:md:col-start-1 anim:md:mt-10 anim:md:justify-start"
					aria-hidden="true"
				>
					{STEPS.map((step) => (
						<li key={step.screen} className="h-1 w-11 overflow-hidden rounded-full bg-white/20">
							<i
								data-fill
								className="block h-full origin-left [scale:var(--fill,0)_1] bg-white"
							/>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
