import type { CategoryCode } from '@beauty/contract';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

const SHAPES = {
  nails: (
    <>
      <Rect x="9" y="3" width="6" height="6" rx="1.5" />
      <Rect x="6" y="9" width="12" height="12" rx="3" />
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

/** Icons are decoration: the button or row around them carries the label. */
export function Icon({ name, color, size = 24, filled = false }: Props) {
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
    >
      {SHAPES[name]}
    </Svg>
  );
}
