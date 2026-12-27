import type {
  BookTextActionAttributes,
  BookTextMark,
  BookTextStyleAttributes,
} from '@active-book/types';

import { isRecord } from '../effects/utils';

import { assertTextActionAttributes } from './storyWindows';
import { assertTextStyleOverrides } from './textStyle';
import { isTextPresetId } from './textPresets';
import { fail } from './utils';

const formattingMarks = new Set([
  'bold',
  'italic',
  'strike',
  'underline',
  'code',
]);

const linkProtocols = new Set([
  'http:',
  'https:',
  'mailto:',
  'tel:',
]);

const attributesNames = [
  'target',
  'rel',
  'class',
];

export type TextPresetReference = (id: string, path: string) => void;

export function assertTextStyleAttributes(value: unknown, path: string): asserts value is BookTextStyleAttributes {
  if (!isRecord(value)) {
    fail(path, 'expected textStyle attributes');
  }

  for (const key of Object.keys(value)) {
    if (key !== 'presetId' && key !== 'overrides') {
      fail(`${path}.${key}`, 'unknown textStyle attribute');
    }
  }

  const { presetId, overrides } = value;

  if (presetId !== null && !isTextPresetId(presetId)) {
    fail(`${path}.presetId`, 'expected a text preset ID or null');
  }

  assertTextStyleOverrides(overrides, `${path}.overrides`);

  if (presetId === null && Object.keys(overrides).length === 0) {
    fail(`${path}.overrides`, 'expected at least one inline style override without a preset');
  }
}

export const isContentLinkAllowed = (href: string): boolean => {
  try {
    const url = new URL(href, 'https://active-book.invalid/');

    return linkProtocols.has(url.protocol);
  } catch {
    return false;
  }
};

const assertMark: (
  value: unknown,
  path: string,
) => asserts value is BookTextMark = (value, path) => {
  if (!isRecord(value) || typeof value.type !== 'string') {
    fail(path, 'expected a mark with a type');
  }

  if (formattingMarks.has(value.type)) {
    return;
  }

  if (value.type === 'textAction') {
    for (const keyCur of Object.keys(value)) {
      if (keyCur !== 'type' && keyCur !== 'attrs') {
        fail(`${path}.${keyCur}`, 'unknown textAction field');
      }
    }

    assertTextActionAttributes(value.attrs, `${path}.attrs`);

    return;
  }

  if (value.type === 'textStyle') {
    const { attrs } = value;

    for (const keyCur of Object.keys(value)) {
      if (keyCur !== 'type' && keyCur !== 'attrs') {
        fail(`${path}.${keyCur}`, 'unknown textStyle field');
      }
    }

    assertTextStyleAttributes(attrs, `${path}.attrs`);

    return;
  }

  if (value.type !== 'link') {
    fail(path, `unknown mark "${value.type}"`);
  }

  const attrs = value.attrs;

  if (!isRecord(attrs) || typeof attrs.href !== 'string' || !isContentLinkAllowed(attrs.href)) {
    fail(`${path}.attrs.href`, 'expected an allowed URL (http, https, mailto, tel or a relative URL)');
  }

  for (const nameCur of attributesNames) {
    const attribute = attrs[nameCur];

    if (attribute !== undefined && attribute !== null && typeof attribute !== 'string') {
      fail(`${path}.attrs.${nameCur}`, 'expected a string or null');
    }
  }
};

type AssertMarksOptions = {
  path: string;
  onPreset?: TextPresetReference;
  allowAction?: boolean;
};

export type MarkedAction = {
  attrs: BookTextActionAttributes;
  path: string;
};

export const assertMarks = (
  value: unknown,
  options: AssertMarksOptions,
): MarkedAction | undefined => {
  const {
    path,
    onPreset,
    allowAction = true,
  } = options;

  if (value === undefined) {
    return;
  }

  if (!Array.isArray(value)) {
    fail(path, 'expected an array of marks');
  }

  const types = new Set<string>();
  let action: MarkedAction | undefined;

  for (const [index, mark] of value.entries()) {
    const markPath = `${path}[${index}]`;

    assertMark(mark, markPath);

    if (types.has(mark.type)) {
      fail(`${path}[${index}]`, `duplicate mark "${mark.type}"`);
    }

    types.add(mark.type);

    if (mark.type === 'textStyle' && mark.attrs.presetId !== null) {
      onPreset?.(mark.attrs.presetId, `${markPath}.attrs.presetId`);
    }

    if (mark.type === 'textAction') {
      if (!allowAction) {
        fail(markPath, 'textAction is not allowed inside a story window');
      }

      action = { attrs: mark.attrs, path: markPath };
    }
  }

  if (types.has('code') && types.size > 1) {
    fail(path, 'code excludes other marks in the standard TipTap schema');
  }

  if (action && types.has('link')) {
    fail(action.path, 'textAction cannot overlap a link');
  }

  return action;
};
