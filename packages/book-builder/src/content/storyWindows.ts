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

  if (!isIdentifier(value.id)) {
    fail(`${path}.id`, 'expected a nonempty phrase ID without surrounding whitespace');
  }

  let fields: readonly string[];

  switch (value.type) {
    case 'openWindow':
      fields = [
        'id',
        'type',
        'windowId',
      ];

      if (!isIdentifier(value.windowId)) {
        fail(`${path}.windowId`, 'expected a nonempty window ID without surrounding whitespace');
      }

      break;
    case 'audio':
      fields = [
        'id',
        'type',
        'effectId',
        'command',
      ];

      if (!isIdentifier(value.effectId)) {
        fail(`${path}.effectId`, 'expected a nonempty effect ID without surrounding whitespace');
      }

      if (value.command !== 'play' && value.command !== 'pause' && value.command !== 'stop') {
        fail(`${path}.command`, 'expected play, pause or stop');
      }

      break;
    default:
      fail(`${path}.type`, 'expected the openWindow or audio action');
  }

  for (const [keyCur, attributeCur] of Object.entries(value)) {
    const isActionSpecificField = keyCur === 'windowId'
      || keyCur === 'effectId'
      || keyCur === 'command';

    // ProseMirror keeps undefined defaults for fields of the other action type until JSON serialization.
    const isUnusedActionField = attributeCur === undefined && isActionSpecificField;

    if (!fields.includes(keyCur) && !isUnusedActionField) {
      fail(`${path}.${keyCur}`, 'unknown textAction attribute');
    }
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

type TextActionRunTarget = Omit<TextActionRun, 'hasText'>;

export const assertSameTextAction = (previous: BookTextActionAttributes, run: TextActionRunTarget) => {
  const { attrs, path } = run;

  const message = `conflicting targets for interactive phrase "${attrs.id}"`;

  if (previous.type !== attrs.type) {
    fail(`${path}.attrs.type`, message);
  }

  if (previous.type === 'openWindow' && attrs.type === 'openWindow' && previous.windowId !== attrs.windowId) {
    fail(`${path}.attrs.windowId`, message);
  }

  if (previous.type === 'audio' && attrs.type === 'audio') {
    if (previous.effectId !== attrs.effectId) {
      fail(`${path}.attrs.effectId`, message);
    }

    if (previous.command !== attrs.command) {
      fail(`${path}.attrs.command`, `conflicting commands for interactive phrase "${attrs.id}"`);
    }
  }
};

export type TextActionRun = {
  attrs: BookTextActionAttributes;
  path: string;
  hasText: boolean;
};

export type TextActionReference = (run: TextActionRun) => void;
