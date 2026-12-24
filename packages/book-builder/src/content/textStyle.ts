import type { BookTextFont, BookTextStyle } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { fail } from './utils';

export const textSizeLimits = { min: 8, max: 96 };

export const textFontFamilies: Readonly<Record<BookTextFont, string>> = {
  roboto: 'Roboto, "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  monospace: 'Consolas, "Liberation Mono", monospace',
};

export const isTextColor = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length !== 7) {
    return false;
  }

  return /^#[0-9a-f]{6}$/iu.test(value);
};

export const isTextSize = (value: unknown): value is number => {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return false;
  }

  return value >= textSizeLimits.min && value <= textSizeLimits.max;
};

export const isTextFont = (value: unknown): value is BookTextFont => {
  return typeof value === 'string' && Object.hasOwn(textFontFamilies, value);
};

export function assertTextStyleOverrides(value: unknown, path: string): asserts value is BookTextStyle {
  if (!isRecord(value) || Object.keys(value).length === 0) {
    fail(path, 'expected at least one inline style override');
  }

  for (const [field, attribute] of Object.entries(value)) {
    const fieldPath = `${path}.${field}`;

    switch (field) {
      case 'color':
      case 'backgroundColor':
        if (!isTextColor(attribute)) {
          fail(fieldPath, 'expected a #RRGGBB color');
        }

        break;
      case 'fontSize':
        if (!isTextSize(attribute)) {
          const errMsg = `expected an integer from ${textSizeLimits.min} to ${textSizeLimits.max}`;

          fail(fieldPath, errMsg);
        }

        break;
      case 'fontFamily':
        if (!isTextFont(attribute)) {
          fail(fieldPath, 'expected a supported font family');
        }

        break;
      default:
        fail(fieldPath, 'unknown inline style property');
    }
  }
}

export const getInlineTextStyle = (overrides: BookTextStyle) => {
  const {
    color,
    backgroundColor,
    fontSize,
    fontFamily,
  } = overrides;

  let scaledSize: string | undefined;
  let familyStack: string | undefined;

  if (fontSize !== undefined) {
    scaledSize = `calc(${fontSize}px * var(--font-scale, 100) / 100)`;
  }

  if (fontFamily !== undefined) {
    familyStack = textFontFamilies[fontFamily];
  }

  return {
    color,
    backgroundColor,
    fontSize: scaledSize,
    fontFamily: familyStack,
  };
};
