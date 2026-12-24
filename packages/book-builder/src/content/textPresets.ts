import type { BookTextPreset } from '@active-book/types';

import { isRecord } from '../effects/utils';
import { uuidPattern } from '../utils/uuid';

import { type TextPresetStyles, assertTextStyle } from './textStyle';
import { fail } from './utils';

const builtinIds = new Set([
  'builtin.action',
  'builtin.link',
  'builtin.comment',
  'builtin.hint',
]);

export const isTextPresetId = (id: unknown): id is string => {
  if (typeof id !== 'string') {
    return false;
  }

  const hasValidId = uuidPattern.test(id) && id === id.toLowerCase();

  return builtinIds.has(id) || hasValidId;
};

export const readTextPresets = (value: unknown): BookTextPreset[] => {
  if (!Array.isArray(value)) {
    fail('textPresets', 'expected an array');
  }

  const presets: BookTextPreset[] = [];
  const ids = new Set<string>();

  for (const [index, entry] of value.entries()) {
    const path = `textPresets[${index}]`;

    if (!isRecord(entry)) {
      fail(path, 'expected a text preset');
    }

    for (const key of Object.keys(entry)) {
      if (key !== 'id' && key !== 'name' && key !== 'style') {
        fail(`${path}.${key}`, 'unknown text preset field');
      }
    }

    const {
      id,
      name,
      style,
    } = entry;

    if (!isTextPresetId(id)) {
      fail(`${path}.id`, 'expected a builtin ID or lowercase UUID');
    }

    if (ids.has(id)) {
      fail(`${path}.id`, `duplicate text preset ID "${id}"`);
    }

    if (typeof name !== 'string' || !name.trim()) {
      fail(`${path}.name`, 'expected a nonempty name');
    }

    assertTextStyle(style, `${path}.style`);

    ids.add(id);

    presets.push({
      id,
      name: name.trim(),
      style,
    });
  }

  return presets;
};

export function assertTextPresetStyles(value: unknown): asserts value is TextPresetStyles {
  if (!isRecord(value)) {
    fail('textStyles', 'expected a text preset index');
  }

  for (const [id, style] of Object.entries(value)) {
    const path = `textStyles.${id}`;

    if (!isTextPresetId(id)) {
      fail(path, 'expected a builtin ID or lowercase UUID');
    }

    assertTextStyle(style, path);
  }
}
