import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { fonts } from './theme';

/** The temporary mark from the mockup, until the name and the icon are chosen. */
export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" aria-hidden>
      <Rect width="200" height="200" rx="52" fill="#7a2e5a" />
      <SvgText x="92" y="138" textAnchor="middle" fontFamily={fonts.display} fontSize="110" fill="#ffffff">
        B
      </SvgText>
      <Path d="M154 36l6 18 18 6-18 6-6 18-6-18-18-6 18-6z" fill="#f2b8c6" />
    </Svg>
  );
}
