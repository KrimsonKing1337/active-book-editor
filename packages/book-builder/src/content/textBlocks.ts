import type { BookTextAlignment } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { fail } from './utils';

export const textAlignments: readonly BookTextAlignment[] = [
  'left',
  'center',
  'right',
  'justify',
];

export const isTextAlignment = (value: unknown): value is BookTextAlignment => {
  return textAlignments.some((alignmentCur) => {
    return alignmentCur === value;
  });
};

const orderedListTypes = new Set([
  '1',
  'a',
  'A',
  'i',
  'I',
]);

type AttributeLocation = {
  type: string;
  path: string;
};

export const assertTextBlockAttributes = (attrs: unknown, location: AttributeLocation): void => {
  const { type, path } = location;

  if (attrs === undefined && type !== 'heading') {
    return;
  }

  if (!isRecord(attrs)) {
    fail(path, 'expected an attributes object');
  }

  if (type === 'heading' && attrs.level !== 1 && attrs.level !== 2) {
    fail(`${path}.level`, 'expected heading level 1 or 2');
  }

  for (const [field, value] of Object.entries(attrs)) {
    const fieldPath = `${path}.${field}`;

    if (field === 'level' && type === 'heading') {
      continue;
    }

    if (field === 'textAlign' && (type === 'paragraph' || type === 'heading')) {
      if (value !== null && !isTextAlignment(value)) {
        fail(fieldPath, 'expected left, center, right, justify or null');
      }

      continue;
    }

    if (type === 'orderedList' && field === 'start') {
      if (!Number.isSafeInteger(value)) {
        fail(fieldPath, 'expected an integer list start');
      }

      continue;
    }

    if (type === 'orderedList' && field === 'type') {
      if (value !== null && (typeof value !== 'string' || !orderedListTypes.has(value))) {
        fail(fieldPath, 'expected a native ordered list marker type or null');
      }

      continue;
    }

    fail(fieldPath, 'unknown text block attribute');
  }
};
