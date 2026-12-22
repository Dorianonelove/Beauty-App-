import { Platform, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useI18n } from '@/i18n';
import { type ColorName, fonts, useColors } from './theme';

const VARIANTS = {
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  strong: { fontFamily: fonts.heavy, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

interface Props extends TextProps {
  variant?: keyof typeof VARIANTS;
  color?: ColorName;
}

/**
 * Latin names must stay on the reading side of an Arabic or Hebrew screen. Phones read `left` as
 * "where the line starts", while a browser takes it literally.
 */
export function useTextStart(): TextStyle {
  const { rtl } = useI18n().language;
  return { textAlign: rtl && Platform.OS === 'web' ? 'right' : 'left' };
}

export function Text({ variant = 'body', color, style, ...rest }: Props) {
  const colors = useColors();
  const start = useTextStart();
  const isHeader = variant === 'title' || variant === 'heading';
  return (
    <RNText
      {...(isHeader ? { role: 'heading' as const } : {})}
      {...rest}
      style={[
        VARIANTS[variant],
        start,
        { color: colors[color ?? (variant === 'small' ? 'muted' : 'ink')] },
        style,
      ]}
    />
  );
}
