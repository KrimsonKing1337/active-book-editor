import type { JSONContent } from '@tiptap/core';

import type { BookTextPreset } from '@active-book/types';

import type { TextPresetStyles } from '@active-book/book-builder/content/textStyle';

export type TextPresetCatalog = {
  presets: readonly BookTextPreset[];
  save: (preset: BookTextPreset) => boolean;
  remove: (id: string) => 'removed' | 'inUse' | 'unavailable';
};

export const indexPresetStyles = (presets: readonly BookTextPreset[]): TextPresetStyles => {
  const entries = presets.map(({ id, style }) => [id, style]);

  return Object.fromEntries(entries);
};

export const hasPresetReference = (node: JSONContent, id: string): boolean => {
  const isReferencedHere = node.marks?.some(({ type, attrs }) => {
    return type === 'textStyle' && attrs?.presetId === id;
  });

  if (isReferencedHere) {
    return true;
  }

  const contentHasPresetReference = node.content?.some((childCur) => {
    return hasPresetReference(childCur, id);
  });

  return contentHasPresetReference ?? false;
};
