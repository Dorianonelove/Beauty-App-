'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';
import { Phone, Screenshot } from './Phone';
import { StoreButtons } from './StoreButtons';

// Left, middle and right phone of the fan.
const FAN = [
	{ screen: 'profile', className: 'h-[82%] -translate-x-[96%] -translate-y-[47%] -rotate-9' },
	{ screen: 'home', className: 'z-10 h-full -translate-x-1/2 -translate-y-1/2' },
	{ screen: 'book', className: 'h-[82%] -translate-x-[4%] -translate-y-[45%] rotate-9' },
];

export function Hero() {
	const { t } = useLanguage();
	const root = useRef<HTMLElement>(null);

	useGSAP(
		(_, contextSafe) => {
			if (!motionAllowed()) return;
			const q = gsap.utils.selector(root);
			const [left, middle, right] = q('[data-phone]');
			const line = q('[data-underline]')[0] as unknown as SVGPathElement;
			const length = line.getTotalLength();

			// Everything is hidden by CSS until its starting position is set.
			gsap.set(q('[data-intro]'), { visibility: 'visible', animation: 'none' });
			gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
			gsap.timeline({ defaults: { ease: 'expo.out' } })
				.from(q('[data-row]'), { yPercent: 115, duration: 1.3, stagger: 0.12 })
				.to(line, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, 0.8)
				.from(q('[data-rise]'), { y: 24, opacity: 0, duration: 1, stagger: 0.12 }, 0.4)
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

	const hidden = 'anim:invisible anim:animate-appear';
	const row = '-mb-[0.14em] block overflow-hidden pb-[0.14em]';

	return (
		<section
			className="wrap grid min-h-[min(100svh,860px)] items-center gap-10 pt-24 pb-6 md:grid-cols-[1.05fr_1fr] md:gap-6"
			ref={root}
		>
			<div>
				<h1 className={`text-[clamp(42px,6.2vw,84px)] font-extrabold ${hidden}`} data-intro>
					<span className={row}>
						<span className="block" data-row>
							{t.h1a}
						</span>
					</span>
					<span className={row}>
						<span className="block" data-row>
							<span className="relative inline-block text-berry">
								{t.h1b}
								<svg
									className="absolute -bottom-[0.1em] left-0 h-[0.22em] w-full overflow-visible fill-none stroke-current stroke-5 [stroke-linecap:round]"
									viewBox="0 0 300 20"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<path data-underline d="M4 14C70 5 190 2 296 9" />
								</svg>
							</span>
						</span>
					</span>
				</h1>
				<p className={`mt-7 max-w-[460px] text-[19px] text-soft ${hidden}`} data-intro data-rise>
					{t.lead}
				</p>
				<div className={`mt-6 md:mt-8 ${hidden}`} data-intro data-rise>
					<StoreButtons />
				</div>
			</div>
			<div
				className={`relative h-[min(520px,118vw)] perspective-[1400px] md:h-[min(660px,76svh)] ${hidden}`}
				aria-hidden="true"
				data-intro
				data-fan
			>
				{FAN.map(({ screen, className }) => (
					<Phone key={screen} className={`absolute top-1/2 left-1/2 ${className}`}>
						<Screenshot name={screen} />
					</Phone>
				))}
			</div>
		</section>
	);
}
