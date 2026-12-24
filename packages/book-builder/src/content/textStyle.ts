import type {
  BookTextFont,
  BookTextStyle,
  BookTextStyleAttributes,
  BookTextStyleOverrides,
} from '@active-book/types';

import { isRecord } from '../effects/utils';

import { fail } from './utils';

export const textSizeLimits = {
  min: 8,
  max: 96,
};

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

const styleKeys: ReadonlySet<string> = new Set<keyof BookTextStyle>([
  'color',
  'backgroundColor',
  'fontFamily',
  'fontSize',
  'weight',
  'underline',
  'opacity',
  'motion',
]);

export const isTextOpacity = (value: unknown): value is number => {
  return typeof value === 'number' && value > 0 && value <= 1;
};

const assertStyleProperties = (value: unknown, options: {
  path: string;
  allowClear: boolean;
}) => {
  const { path, allowClear } = options;

  if (!isRecord(value)) {
    fail(path, 'expected a text style object');
  }

  for (const [field, attribute] of Object.entries(value)) {
    const fieldPath = `${path}.${field}`;

    if (!styleKeys.has(field)) {
      fail(fieldPath, 'unknown inline style property');
    }

    if (allowClear && attribute === null) {
      continue;
    }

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
      case 'weight':
        if (attribute !== 400 && attribute !== 600 && attribute !== 700) {
          fail(fieldPath, 'expected font weight 400, 600 or 700');
        }

        break;
      case 'underline':
        if (typeof attribute !== 'boolean') {
          fail(fieldPath, 'expected a boolean');
        }

        break;
      case 'opacity':
        if (!isTextOpacity(attribute)) {
          fail(fieldPath, 'expected opacity greater than 0 and at most 1');
        }

        break;
      case 'motion':
        if (attribute !== 'none' && attribute !== 'nudge') {
          fail(fieldPath, 'expected none or nudge');
        }

        break;
    }
  }
};

export function assertTextStyle(value: unknown, path: string): asserts value is BookTextStyle {
  assertStyleProperties(value, { path, allowClear: false });
}

export function assertTextStyleOverrides(value: unknown, path: string): asserts value is BookTextStyleOverrides {
  assertStyleProperties(value, { path, allowClear: true });
}

export type TextPresetStyles = Readonly<Record<string, BookTextStyle>>;

export const resolveTextStyle = (
  attrs: BookTextStyleAttributes,
  presets: TextPresetStyles = {},
): BookTextStyle => {
  const { presetId, overrides } = attrs;

  let base: BookTextStyle = {};

  if (presetId !== null && Object.hasOwn(presets, presetId)) {
    base = presets[presetId];
  }

  const combined = {
    ...base,
    ...overrides,
  };

  const entries = Object.entries(combined).filter(([, property]) => {
    return property !== null;
  });

  return Object.fromEntries(entries);
};

export const getInlineTextStyle = (
  resolved: BookTextStyle,
  marks: ReadonlySet<string> = new Set(),
) => {
  const {
    color,
    backgroundColor,
    fontSize,
    fontFamily,
    weight,
    underline,
    opacity,
  } = resolved;

  let scaledSize: string | undefined;
  let familyStack: string | undefined;

  if (fontSize !== undefined) {
    scaledSize = `calc(${fontSize}px * var(--font-scale, 100) / 100)`;
  }

  if (fontFamily !== undefined) {
    familyStack = textFontFamilies[fontFamily];
  }

  let fontWeight = weight;
  let textDecorationLine: 'underline' | undefined;

  if (marks.has('bold')) {
    fontWeight = 700;
  }

  if (underline || marks.has('underline')) {
    textDecorationLine = 'underline';
  }

  return {
    color,
    backgroundColor,
    fontSize: scaledSize,
    fontFamily: familyStack,
    fontWeight,
    textDecorationLine,
    opacity,
  };
};
