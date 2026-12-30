import type { CategoryCode } from '@beauty/contract';
import { useI18n } from '@/i18n';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

const SHAPES = {
	nails: (
		<>
			<Rect x="9" y="3" width="6" height="6" rx="1.5" />
			<Rect x="6" y="9" width="12" height="12" rx="3" />
		</>
	),
	pedicure: (
		<>
			<Path d="M8 9c3 0 5 2 5 5s-1 7-4 7-4-3-4-6 0-6 3-6z" />
			<Circle cx="8" cy="4.5" r="1.7" />
			<Circle cx="12.5" cy="5.5" r="1.3" />
			<Circle cx="16" cy="8" r="1.2" />
			<Circle cx="18" cy="11.5" r="1" />
		</>
	),
	lashes: (
		<Path d="M3 10c3 4 6 5 9 5s6-1 9-5M6 13.5 5 16M9 14.7l-.4 2.6M12 15v3M15 14.7l.4 2.6M18 13.5l1 2.5" />
	),
	brows: <Path d="M3 14c4-5 10-6 18-3M5 17c3-2.5 7-3 12-2" />,
	makeup: <Path d="M8 21h8v-9H8zM10 12V7l4-4v9" />,
	skin: <Path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11zM10 14a2 2 0 0 0 2 2" />,
	hair: (
		<>
			<Circle cx="6" cy="6" r="3" />
			<Circle cx="6" cy="18" r="3" />
			<Path d="M8.5 7.5 20 18M8.5 16.5 20 6" />
		</>
	),
	massage: (
		<>
			<Ellipse cx="12" cy="18" rx="8" ry="3" />
			<Ellipse cx="12" cy="12" rx="6" ry="3" />
			<Ellipse cx="12" cy="6.5" rx="4" ry="2.5" />
		</>
	),
	pmu: <Path d="M3 8c4-4 9-5 14-3M20 9l-8 8-3 1 1-3 8-8zM4 21h9" />,
	inj: <Path d="m17 3 4 4M19 5l-3 3M9 8l7 7M10 7l7 7-6 5H7v-4zM7 18l-4 3M12 11l1.500 1.500" />,
	laser: <Path d="M9 3h6v6l-1 3h-4L9 9zM12 15v3M8 14.500 6 17M16 14.500l2 2.500M4 21h16" />,
	tattoo: (
		<Path d="M12 9v10M12 11C10 5 4 4 4 8c0 3 4 5 8 4M12 11c2-6 8-7 8-3 0 3-4 5-8 4M12 13c-3 0-6 3-4 5 2 1 4-2 4-4M12 13c3 0 6 3 4 5-2 1-4-2-4-4M12 9l-2-4M12 9l2-4" />
	),
	store: (
		<Path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5" />
	),
	bookmark: <Path d="M6 3h12v18l-6-4.500L6 21z" />,
	phone: (
		<Path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z" />
	),
	send: <Path d="M4 12 20 4l-5 16-3-7z" />,
	map: <Path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />,
	talk: <Path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5" />,
	document: <Path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13l2 2 4-4" />,
	aim: (
		<>
			<Circle cx="12" cy="12" r="6" />
			<Path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
		</>
	),
	pin: (
		<>
			<Path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z" />
			<Circle cx="12" cy="9.500" r="2.500" />
		</>
	),
	filters: <Path d="M4 7h16M7 12h10M10 17h4" />,
	grid: (
		<>
			<Rect x="4" y="4" width="6" height="6" rx="1.5" />
			<Rect x="14" y="4" width="6" height="6" rx="1.5" />
			<Rect x="4" y="14" width="6" height="6" rx="1.5" />
			<Rect x="14" y="14" width="6" height="6" rx="1.5" />
		</>
	),
	down: <Path d="m6 9 6 6 6-6" />,
	up: <Path d="m6 15 6-6 6 6" />,
	plus: <Path d="M12 5v14M5 12h14" />,
	minus: <Path d="M5 12h14" />,
	more: (
		<>
			<Circle cx="5" cy="12" r="1" />
			<Circle cx="12" cy="12" r="1" />
			<Circle cx="19" cy="12" r="1" />
		</>
	),
	search: (
		<>
			<Circle cx="11" cy="11" r="7" />
			<Path d="m20 20-4-4" />
		</>
	),
	wall: (
		<>
			<Rect x="3" y="3" width="18" height="18" rx="3" />
			<Path d="M3 9h18M9 21V9" />
		</>
	),
	calendar: (
		<>
			<Rect x="3" y="5" width="18" height="16" rx="3" />
			<Path d="M3 10h18M8 3v4M16 3v4" />
		</>
	),
	heart: (
		<Path d="M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20z" />
	),
	user: (
		<>
			<Circle cx="12" cy="8" r="4" />
			<Path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7" />
		</>
	),
	back: <Path d="m15 5-7 7 7 7" />,
	next: <Path d="m9 5 7 7-7 7" />,
	close: <Path d="M6 6l12 12M18 6 6 18" />,
	check: <Path d="m5 12.500 5 5 9-11" />,
	star: (
		<Path d="M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100-4.400-4.300 6.100-.9z" />
	),
};
export type IconName = keyof typeof SHAPES | CategoryCode;

interface Props {
	name: IconName;
	color: string;
	size?: number;
	filled?: boolean;
}

export function Icon({ name, color, size = 24, filled = false }: Props) {
	const { rtl } = useI18n().language;
	const flipped = rtl && (name === 'back' || name === 'next' || name === 'send');
	return (
		<Svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill={filled ? color : 'none'}
			stroke={color}
			strokeWidth={1.75}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden
			style={flipped ? { transform: [{ scaleX: -1 }] } : undefined}
		>
			{SHAPES[name]}
		</Svg>
	);
}
