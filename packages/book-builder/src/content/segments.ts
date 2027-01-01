import type { BookSegmentAttributes } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { fail } from './utils';

export type SegmentReference = (attrs: BookSegmentAttributes, path: string) => void;

const isIdentifier = (value: unknown): value is string => {
  return typeof value === 'string' && value.length > 0 && value === value.trim();
};

export function assertSegmentAttributes(value: unknown, path: string): asserts value is BookSegmentAttributes {
  if (!isRecord(value)) {
    fail(path, 'expected segment attributes');
  }

  for (const keyCur of Object.keys(value)) {
    if (keyCur !== 'id'
      && keyCur !== 'label'
      && keyCur !== 'showLabel'
      && keyCur !== 'isInitial'
      && keyCur !== 'effectIds') {
      fail(`${path}.${keyCur}`, 'unknown segment attribute');
    }
  }

  const {
    id,
    label,
    showLabel,
    isInitial,
    effectIds,
  } = value;

  if (!isIdentifier(id)) {
    fail(`${path}.id`, 'expected a nonempty ID without surrounding whitespace');
  }

  if (typeof label !== 'string' || !label.trim()) {
    fail(`${path}.label`, 'expected a nonempty label');
  }

  if (Object.hasOwn(value, 'showLabel') && typeof showLabel !== 'boolean') {
    fail(`${path}.showLabel`, 'expected a boolean');
  }

  if (Object.hasOwn(value, 'isInitial') && typeof isInitial !== 'boolean') {
    fail(`${path}.isInitial`, 'expected a boolean');
  }

  if (!Object.hasOwn(value, 'effectIds')) {
    return;
  }

  if (!Array.isArray(effectIds)) {
    fail(`${path}.effectIds`, 'expected an array of effect IDs');
  }

  const seen = new Set<string>();

  for (const [index, effectId] of effectIds.entries()) {
    const address = `${path}.effectIds[${index}]`;

    if (!isIdentifier(effectId)) {
      fail(address, 'expected a nonempty effect ID without surrounding whitespace');
    }

    if (seen.has(effectId)) {
      fail(address, `duplicate effect ID "${effectId}" in this segment`);
    }

    seen.add(effectId);
  }
}
