'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import { Phone, Screenshot } from './Phone';
import { StoreButtons } from './StoreButtons';

// Left, middle and right phone of the fan. Each rises on its own, so that the CSS entrance never
// competes with the transforms that scrolling applies to the phone inside.
const FAN = [
	{
		screen: 'profile',
		entrance: '[animation-delay:200ms] [--turn:12deg]',
		className: 'h-[82%] -translate-x-[96%] -translate-y-[47%] -rotate-9',
	},
	{
		screen: 'home',
		entrance: 'z-10 [animation-delay:100ms]',
		className: 'h-full -translate-x-1/2 -translate-y-1/2',
	},
	{
		screen: 'book',
		entrance: '[animation-delay:300ms] [--turn:-12deg]',
		className: 'h-[82%] -translate-x-[4%] -translate-y-[45%] rotate-9',
	},
];

export function Hero() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		(_, contextSafe) => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			const [left, middle, right] = q('[data-phone]');
			// The fan opens as the page scrolls. Values are relative to the CSS positions.
			const scroll = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.6 };
			gsap.timeline({ scrollTrigger: scroll, defaults: { ease: 'none' } })
				.to(middle!, { yPercent: '-=10', scale: 1.06 }, 0)
				.to(left!, { xPercent: '-=28', yPercent: '+=8', rotationY: 28 }, 0)
				.to(right!, { xPercent: '+=28', yPercent: '-=18', rotationY: -28 }, 0);

			if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
			const tiltX = gsap.quickTo(q('[data-fan]'), 'rotationX', { duration: 0.8 });
			const tiltY = gsap.quickTo(q('[data-fan]'), 'rotationY', { duration: 0.8 });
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

	const row = '-mb-[0.14em] block overflow-hidden pb-[0.14em]';

	return (
		<section
			className="wrap grid min-h-[min(100svh,860px)] items-center gap-10 pt-24 pb-6 md:grid-cols-[1.05fr_1fr] md:gap-6"
			ref={root}
		>
			<div>
				<h1 className="text-[clamp(42px,6.2vw,84px)] font-extrabold">
					<span className={row}>
						<span className="block anim:animate-headline">{t.h1a}</span>
					</span>
					<span className={row}>
						<span className="block anim:animate-headline anim:[animation-delay:120ms]">
							<span className="relative inline-block text-berry">
								{t.h1b}
								<svg
									className="absolute -bottom-[0.1em] left-0 h-[0.22em] w-full overflow-visible fill-none stroke-current stroke-5 [stroke-linecap:round]"
									viewBox="0 0 300 20"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<path
										className="[stroke-dasharray:1] anim:animate-draw"
										pathLength={1}
										d="M4 14C70 5 190 2 296 9"
									/>
								</svg>
							</span>
						</span>
					</span>
				</h1>
				{/* The text only slides, so it is readable from the first paint. */}
				<p className="mt-7 max-w-[460px] text-[19px] text-soft anim:animate-lift">{t.lead}</p>
				<div className="mt-6 md:mt-8 anim:animate-lift anim:[animation-delay:120ms]">
					<StoreButtons />
				</div>
			</div>
			<div
				className="relative h-[min(520px,118vw)] perspective-[1400px] md:h-[min(660px,76svh)]"
				aria-hidden="true"
				data-fan
			>
				{FAN.map(({ screen, entrance, className }) => (
					<div key={screen} className={`absolute inset-0 anim:animate-phone ${entrance}`}>
						<Phone className={`absolute top-1/2 left-1/2 ${className}`}>
							<Screenshot name={screen} priority={screen === 'home'} />
						</Phone>
					</div>
				))}
			</div>
		</section>
	);
}
