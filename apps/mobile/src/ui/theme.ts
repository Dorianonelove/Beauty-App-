import { createContext } from 'react';
import { useColorScheme } from 'react-native';

const light = {
  background: '#ffffff',
  soft: '#fbf1f3',
  ink: '#2a1e24',
  muted: '#6a5861',
  line: '#eedfe5',
  accent: '#7a2e5a',
  button: '#7a2e5a',
  onButton: '#ffffff',
  pink: '#f2b8c6',
  onPink: '#4e1b39',
  ok: '#1f5a36',
  okSoft: '#e3f1e8',
  danger: '#a3213f',
  star: '#d9486e',
  shade: '#1d1319a0',
};
export type Colors = typeof light;

const dark: Colors = {
  background: '#1d1319',
  soft: '#2a1c24',
  ink: '#fbf1f3',
  muted: '#c9b3bd',
  line: '#443039',
  accent: '#f2b8c6',
  button: '#97406f',
  onButton: '#ffffff',
  pink: '#f2b8c6',
  onPink: '#4e1b39',
  ok: '#a9e0bd',
  okSoft: '#1f3a2a',
  danger: '#ff9db0',
  star: '#e8668a',
  shade: '#000000b0',
};

export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const fonts = {
  regular: 'Manrope_500Medium',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
  display: 'Unbounded_700Bold',
} as const;

/** True inside a tinted box, where controls and tags need the plain background to stand out. */
export const OnTint = createContext(false);
