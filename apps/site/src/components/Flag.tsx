import type { ReactNode } from 'react';
import type { Language } from '../i18n/languages';

const DRAWINGS: Record<Language, ReactNode> = {
	uk: (
		<>
			<path fill="#0057b7" d="M0 0h24v12H0z" />
			<path fill="#ffd700" d="M0 12h24v12H0z" />
		</>
	),
	ru: (
		<>
			<path fill="#fff" d="M0 0h24v8H0z" />
			<path fill="#0039a6" d="M0 8h24v8H0z" />
			<path fill="#d52b1e" d="M0 16h24v8H0z" />
		</>
	),
	en: (
		<>
			<path fill="#012169" d="M0 0h24v24H0z" />
			<path stroke="#fff" strokeWidth="5" d="m0 0 24 24M24 0 0 24" />
			<path stroke="#c8102e" strokeWidth="2" d="m0 0 24 24M24 0 0 24" />
			<path stroke="#fff" strokeWidth="8" d="M12 0v24M0 12h24" />
			<path stroke="#c8102e" strokeWidth="4.8" d="M12 0v24M0 12h24" />
		</>
	),
};

/** Drawn rather than an emoji, because Windows shows flag emoji as two letters. */
export function Flag({ language, className }: { language: Language; className?: string }) {
	return (
		<svg className={className} viewBox="0 0 24 24" aria-hidden="true">
			{DRAWINGS[language]}
		</svg>
	);
}
