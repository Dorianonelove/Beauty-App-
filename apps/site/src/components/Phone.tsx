import type { ReactNode } from 'react';

/** A phone frame. The parent sets its size; the screenshots are its children. */
export function Phone({ className = '', children }: { className?: string; children: ReactNode }) {
	return (
		<div
			data-phone
			className={`aspect-[390/884] rounded-[12%/5.3%] bg-[#120910] p-[1.1%] shadow-[0_0_0_1.5px_#5b4a53,0_40px_70px_-20px_rgb(39_16_29/0.45)] ${className}`}
		>
			<div className="@container relative h-full overflow-hidden rounded-[10.5%/4.6%] bg-[#1d1319]">
				{children}
				<span className="absolute top-[3cqw] left-[9cqw] text-[4cqw] leading-none font-semibold text-white">
					9:41
				</span>
				<span className="absolute top-[2.4cqw] left-1/2 h-[7cqw] w-[27cqw] -translate-x-1/2 rounded-full bg-black" />
			</div>
		</div>
	);
}

type ScreenshotProps = { name: string; alt?: string; lazy?: boolean; priority?: boolean };

export function Screenshot({ name, alt = '', lazy, priority }: ScreenshotProps) {
	return (
		<img
			className="absolute bottom-0 left-0 h-auto w-full"
			src={`/img/${name}-720.avif`}
			srcSet={[360, 540, 720].map((width) => `/img/${name}-${width}.avif ${width}w`).join(', ')}
			sizes="(max-width: 859px) 63vw, 300px"
			alt={alt}
			width={720}
			height={1558}
			loading={lazy ? 'lazy' : 'eager'}
			fetchPriority={priority ? 'high' : undefined}
		/>
	);
}
