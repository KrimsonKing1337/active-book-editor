import type { JSONContent } from '@tiptap/core';

import type { BookTextPreset } from '@active-book/types';

import type { TextPresetStyles } from '@active-book/book-builder/content/textStyle';

export type TextPresetCatalog = {
  presets: readonly BookTextPreset[];
  save: (preset: BookTextPreset) => boolean;
  remove: (id: string) => 'removed' | 'inUse' | 'unavailable';
};

export const indexPresetStyles = (presets: readonly BookTextPreset[]): TextPresetStyles => {
  return Object.fromEntries(presets.map(({ id, style }) => [id, style]));
};

export const hasPresetReference = (node: JSONContent, id: string): boolean => {
  const isReferencedHere = node.marks?.some(({ type, attrs }) => type === 'textStyle' && attrs?.presetId === id);

  if (isReferencedHere) {
    return true;
  }

  return node.content?.some((child) => hasPresetReference(child, id)) ?? false;
};
