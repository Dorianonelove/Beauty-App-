import '@fontsource-variable/onest';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { MOTION_SCRIPT } from '../lib/motion';

export const metadata: Metadata = {
	title: 'Belora: запис до майстрів краси',
	description: 'Belora: ваш майстер краси вже поруч. Ціни, фото робіт, відгуки та запис без дзвінків.',
};

export const viewport: Viewport = { themeColor: '#f7f2ee', viewportFit: 'cover' };

export default function Layout({ children }: { children: ReactNode }) {
	return (
		// The script below adds a class before React starts, which React must not treat as a mismatch.
		<html lang="uk" suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} />
			</head>
			<body>{children}</body>
		</html>
	);
}
