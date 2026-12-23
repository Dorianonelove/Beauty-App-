import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { Message } from '@/i18n/languages';
import { storage } from '@/lib/storage';

const LIGHT_MAP = {
  land: '#f6f0ea',
  sea: '#bfe0ea',
  green: '#d9e6cf',
  sand: '#f6e2b8',
  road: '#ffffff',
  main: '#f3bfa9',
  path: '#e3d6cf',
};
const DARK_MAP = {
  land: '#2b2228',
  sea: '#1c3a47',
  green: '#2c3a2c',
  sand: '#5a4a30',
  road: '#584650',
  main: '#8d5a4c',
  path: '#40323a',
};
const NAVY_MAP = {
  land: '#1b2745',
  sea: '#0a3350',
  green: '#1d3b3d',
  sand: '#57503c',
  road: '#41548a',
  main: '#a07a66',
  path: '#2a3a66',
};

const PALETTES = {
  light: {
    dark: false,
    background: '#ffffff',
    soft: '#fbf1f3',
    ink: '#2a1e24',
    muted: '#6a5861',
    line: '#eedfe5',
    accent: '#7a2e5a',
    button: '#7a2e5a',
    onButton: '#ffffff',
    deep: '#5e2045',
    pink: '#f2b8c6',
    onPink: '#4e1b39',
    ok: '#1f5a36',
    okSoft: '#e3f1e8',
    danger: '#a3213f',
    star: '#d9486e',
    shade: '#1d1319a0',
    map: LIGHT_MAP,
  },
  dark: {
    dark: true,
    background: '#1d1319',
    soft: '#2a1c24',
    ink: '#fbf1f3',
    muted: '#c9b3bd',
    line: '#443039',
    accent: '#f2b8c6',
    button: '#97406f',
    onButton: '#ffffff',
    deep: '#5e2045',
    pink: '#f2b8c6',
    onPink: '#4e1b39',
    ok: '#a9e0bd',
    okSoft: '#1f3a2a',
    danger: '#ff9db0',
    star: '#e8587d',
    shade: '#000000b0',
    map: DARK_MAP,
  },
  aqua: {
    dark: false,
    background: '#b4e8e2',
    soft: '#daf5f2',
    ink: '#0d2c2e',
    muted: '#2f5557',
    line: '#86cec7',
    accent: '#07595b',
    button: '#0a6466',
    onButton: '#ffffff',
    deep: '#0b5153',
    pink: '#ffd0d9',
    onPink: '#4e1b39',
    ok: '#14532d',
    okSoft: '#eefbe6',
    danger: '#a3213f',
    star: '#b8244f',
    shade: '#1d1319a0',
    map: LIGHT_MAP,
  },
  rose: {
    dark: false,
    background: '#fbdbe3',
    soft: '#fff0f3',
    ink: '#38132a',
    muted: '#6e4358',
    line: '#efb6c4',
    accent: '#8a2456',
    button: '#a03168',
    onButton: '#ffffff',
    deep: '#7a2350',
    pink: '#f3a9bc',
    onPink: '#3f102b',
    ok: '#1f5a36',
    okSoft: '#e3f1e8',
    danger: '#a3213f',
    star: '#c02554',
    shade: '#1d1319a0',
    map: LIGHT_MAP,
  },
  lilac: {
    dark: false,
    background: '#e0d6f7',
    soft: '#f3eefd',
    ink: '#241840',
    muted: '#554674',
    line: '#c5b4ea',
    accent: '#54339a',
    button: '#6843b0',
    onButton: '#ffffff',
    deep: '#4a2c88',
    pink: '#fbc9dc',
    onPink: '#4e1b39',
    ok: '#1f5a36',
    okSoft: '#e6f5e6',
    danger: '#a3213f',
    star: '#bd2458',
    shade: '#1d1319a0',
    map: LIGHT_MAP,
  },
  beige: {
    dark: false,
    background: '#f1e2cc',
    soft: '#fcf5e9',
    ink: '#33231a',
    muted: '#665040',
    line: '#dcc5a5',
    accent: '#74421f',
    button: '#85502c',
    onButton: '#ffffff',
    deep: '#613a20',
    pink: '#f5c3b8',
    onPink: '#4a1c1c',
    ok: '#2c5a26',
    okSoft: '#e6f0d8',
    danger: '#a3213f',
    star: '#b8284e',
    shade: '#1d1319a0',
    map: LIGHT_MAP,
  },
  navy: {
    dark: true,
    background: '#0f1b38',
    soft: '#1a294e',
    ink: '#eff3ff',
    muted: '#b4c1e0',
    line: '#31436f',
    accent: '#abc6ff',
    button: '#3b61b8',
    onButton: '#ffffff',
    deep: '#27468f',
    pink: '#f2b8c6',
    onPink: '#4e1b39',
    ok: '#a9e0bd',
    okSoft: '#1b4038',
    danger: '#ff9db0',
    star: '#ff7d9d',
    shade: '#000000b0',
    map: NAVY_MAP,
  },
};
type Palette = keyof typeof PALETTES;
export type Colors = (typeof PALETTES)[Palette];
/** Colours that text and icons can take. */
export type ColorName = { [K in keyof Colors]: Colors[K] extends string ? K : never }[keyof Colors];

export type Look = Palette | 'auto';
export const LOOKS: Record<Look, Message> = {
  dark: 'Тёмное',
  light: 'Светлое',
  auto: 'Как в телефоне',
  aqua: 'Бирюзовое',
  rose: 'Пудровое',
  lilac: 'Лавандовое',
  beige: 'Бежевое',
  navy: 'Тёмно-синее',
};
const isLook = (value: string | null): value is Look => value !== null && value in LOOKS;
export const paletteOf = (look: Palette): Colors => PALETTES[look];

const KEY = 'look';
interface Theme {
  colors: Colors;
  look: Look;
  setLook: (look: Look) => void;
  ready: boolean;
}
const ThemeContext = createContext<Theme>({
  colors: PALETTES.dark,
  look: 'dark',
  setLook: () => undefined,
  ready: true,
});
export const useTheme = (): Theme => useContext(ThemeContext);
export const useColors = (): Colors => useTheme().colors;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [look, setLook] = useState<Look>('dark');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    storage
      .get(KEY)
      .then((saved) => isLook(saved) && setLook(saved))
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);
  const palette = look === 'auto' ? (system === 'dark' ? 'dark' : 'light') : look;
  const value = useMemo<Theme>(
    () => ({
      colors: PALETTES[palette],
      look,
      ready,
      setLook: (next) => {
        setLook(next);
        void storage.set(KEY, next).catch(() => undefined);
      },
    }),
    [palette, look, ready],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export const fonts = {
  regular: 'Manrope_500Medium',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
  display: 'Unbounded_700Bold',
} as const;

/** True inside a tinted box, where controls and tags need the plain background to stand out. */
export const OnTint = createContext(false);
