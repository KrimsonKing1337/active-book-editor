import type { BookStoryWindowNode, BookTextActionAttributes } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { fail } from './utils';

const isIdentifier = (value: unknown): value is string => {
  return typeof value === 'string' && value.length > 0 && value === value.trim();
};

export function assertTextActionAttributes(value: unknown, path: string): asserts value is BookTextActionAttributes {
  if (!isRecord(value)) {
    fail(path, 'expected textAction attributes');
  }

  for (const keyCur of Object.keys(value)) {
    if (keyCur !== 'id' && keyCur !== 'type' && keyCur !== 'windowId') {
      fail(`${path}.${keyCur}`, 'unknown textAction attribute');
    }
  }

  if (!isIdentifier(value.id)) {
    fail(`${path}.id`, 'expected a nonempty phrase ID without surrounding whitespace');
  }

  if (value.type !== 'openWindow') {
    fail(`${path}.type`, 'expected the openWindow action');
  }

  if (!isIdentifier(value.windowId)) {
    fail(`${path}.windowId`, 'expected a nonempty window ID without surrounding whitespace');
  }
}

export function assertStoryWindowAttributes(
  value: unknown,
  path: string,
): asserts value is BookStoryWindowNode['attrs'] {
  if (!isRecord(value)) {
    fail(path, 'expected storyWindow attributes');
  }

  for (const keyCur of Object.keys(value)) {
    if (keyCur !== 'id' && keyCur !== 'title') {
      fail(`${path}.${keyCur}`, 'unknown storyWindow attribute');
    }
  }

  if (!isIdentifier(value.id)) {
    fail(`${path}.id`, 'expected a nonempty window ID without surrounding whitespace');
  }

  if (typeof value.title !== 'string' || !value.title.trim()) {
    fail(`${path}.title`, 'expected a nonempty window title');
  }
}

export type TextActionRun = {
  attrs: BookTextActionAttributes;
  path: string;
  hasText: boolean;
};

export type TextActionReference = (run: TextActionRun) => void;
