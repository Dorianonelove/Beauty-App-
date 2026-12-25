import styles from './Logo.module.css';

export function Logo({ className = '' }: { className?: string }) {
	return (
		<a className={`${styles.logo} ${className}`} href="#main">
			<i>B</i>Belora
		</a>
	);
}
