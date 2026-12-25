'use client';

import { useRef } from 'react';
import { useLanguage } from '../i18n/useLanguage';
import { LINKS } from '../lib/links';
import { gsap, motionAllowed, useGSAP } from '../lib/motion';

const STORES = [
	{
		id: 'appStore',
		name: 'App Store',
		icon: 'M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8c-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.9 2.3 1.1-.1 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.8-2.2.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.5zM14.1 5.9c.6-.8 1.1-1.8.9-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1.1.1 2.1-.5 2.8-1.3z',
	},
	{
		id: 'googlePlay',
		name: 'Google Play',
		icon: 'M6 3.8c0-.9 1-1.4 1.7-1l12 7.9c.7.5.7 1.5 0 2l-12 7.9c-.7.5-1.7 0-1.7-1z',
	},
] as const;

export function StoreButtons({ className = '' }: { className?: string }) {
	const { t } = useLanguage();
	const root = useRef<HTMLDivElement>(null);

	// The buttons lean towards a mouse pointer.
	useGSAP(
		(_, contextSafe) => {
			if (!motionAllowed() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
			const cleanups = [...root.current!.children].map((node) => {
				const x = gsap.quickTo(node, 'x', { duration: 0.4 });
				const y = gsap.quickTo(node, 'y', { duration: 0.4 });
				const move = contextSafe!((e: PointerEvent) => {
					const box = node.getBoundingClientRect();
					x((e.clientX - box.x - box.width / 2) * 0.12);
					y((e.clientY - box.y - box.height / 2) * 0.25);
				}) as EventListener;
				const leave = contextSafe!(() => {
					x(0);
					y(0);
				}) as EventListener;
				node.addEventListener('pointermove', move);
				node.addEventListener('pointerleave', leave);
				return () => {
					node.removeEventListener('pointermove', move);
					node.removeEventListener('pointerleave', leave);
				};
			});
			return () => cleanups.forEach((clean) => clean());
		},
		{ scope: root },
	);

	return (
		<div className={`flex flex-wrap gap-3 ${className}`} ref={root}>
			{STORES.map((store) => {
				const url = LINKS[store.id];
				// Until the app is in a store this is not a link at all.
				const Tag = url ? 'a' : 'span';
				return (
					<Tag
						key={store.id}
						className="flex min-w-40 flex-1 items-center gap-3 rounded-2xl bg-ink px-3.5 py-3 leading-tight text-white md:min-w-[190px] md:flex-none md:pr-5.5 md:pl-4.5 [&[href]]:hover:bg-berry"
						{...(url && { href: url })}
					>
						<svg
							className="size-6.5 flex-none fill-current"
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d={store.icon} />
						</svg>
						<span>
							<small className="block text-xs opacity-70">{url ? t.on : t.soon}</small>
							<b className="text-[17px] font-semibold">{store.name}</b>
						</span>
					</Tag>
				);
			})}
		</div>
	);
}
