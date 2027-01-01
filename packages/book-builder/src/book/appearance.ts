import { isRecord } from '../effects/utils';

export type BookAppearance = {
  base: 'light' | 'dark';
  accent: string;
};

export const defaultBookAppearance: BookAppearance = {
  base: 'dark',
  accent: '#ff0000',
};

export const readBookAppearance = (appearance: unknown): BookAppearance | undefined => {
  if (appearance === undefined) {
    return;
  }

  if (!isRecord(appearance)) {
    throw new Error('book.appearance: expected a theme object');
  }

  const { base, accent } = appearance;

  if (base !== 'light' && base !== 'dark') {
    throw new Error('book.appearance.base: expected light or dark');
  }

  if (typeof accent !== 'string' || !/^#[0-9a-f]{6}$/iu.test(accent)) {
    throw new Error('book.appearance.accent: expected a color in #RRGGBB format');
  }

  return { base, accent };
};

const getAccentForeground = (accent: string) => {
  const channels = [
    1,
    3,
    5,
  ].map((offset) => {
    const value = Number.parseInt(accent.slice(offset, offset + 2), 16) / 255;

    if (value <= 0.04045) {
      return value / 12.92;
    }

    return ((value + 0.055) / 1.055) ** 2.4;
  });

  const [
    red,
    green,
    blue,
  ] = channels;
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

  return luminance > 0.179 ? '#000' : '#fff';
};

export const getBookTheme = ({ base, accent }: BookAppearance) => {
  const dark = base === 'dark';
  const text = dark ? '#f5f5f5' : '#202020';

  return {
    main: accent,
    secondary: text,
    hover: `color-mix(in srgb, ${accent}, ${text})`,
    bg: dark ? '#111' : '#fff',
    overflow: dark ? '#000e' : '#fffe',
    'text-shadow-for-hover': dark ? '#ffffff7f' : '#1111117f',
    accent,
    'on-main': getAccentForeground(accent),
  };
};
