import type { BookTextPreset } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { type TextPresetStyles, assertTextStyle } from './textStyle';
import { fail } from './utils';

export const builtinTextPresetIds = {
  action: 'ab.preset.action',
  link: 'ab.preset.link',
  comment: 'ab.preset.comment',
  easterEgg: 'ab.preset.easterEgg',
} as const;

const builtinIds = new Set<string>(Object.values(builtinTextPresetIds));

export const isTextPresetId = (id: unknown): id is string => {
  if (typeof id !== 'string') {
    return false;
  }

  if (id.length === 0 || id !== id.trim()) {
    return false;
  }

  const isReservedId = id.startsWith('ab.');

  if (isReservedId) {
    return builtinIds.has(id);
  }

  return true;
};

const invalidIdMessage = 'expected a builtin ID or a nonempty trimmed ID outside the ab. namespace';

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
      fail(`${path}.id`, invalidIdMessage);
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
      fail(path, invalidIdMessage);
    }

    assertTextStyle(style, path);
  }
}
