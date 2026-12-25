import type { ReactNode } from 'react';
import styles from './Phone.module.css';

/** A phone frame. The parent sets its size; the screenshots are its children. */
export function Phone({ className = '', children }: { className?: string; children: ReactNode }) {
	return (
		<div className={`${styles.phone} ${className}`}>
			<div className={styles.screen}>{children}</div>
		</div>
	);
}

export function Screenshot({ name, alt = '', lazy }: { name: string; alt?: string; lazy?: boolean }) {
	return (
		<img
			src={`/img/${name}.webp`}
			alt={alt}
			width={720}
			height={1558}
			loading={lazy ? 'lazy' : 'eager'}
		/>
	);
}
