import type { JSONContent } from '@tiptap/core';

import type { AuthoredEffect } from '@active-book/types';

import { validateAuthoredEffects } from '../authoredEffects/validation';
import { isRecord } from '../effects/utils';

export type BookPage = {
  id: string;
  document: JSONContent;
};

export type BookDocument = {
  type: 'book';
  pages: BookPage[];
  effects: AuthoredEffect[];
};

const pageEffectsKeys = [
  'pageEffects',
  'visualEffects',
  'audioEffects',
  'hardwareEffects',
  'effects',
] as const;

export const assertPageEffectAttributes = (attrs: Record<string, unknown>, path: string) => {
  for (const keyCur of pageEffectsKeys) {
    if (Object.hasOwn(attrs, keyCur)) {
      throw new Error(`${path}.${keyCur}: declare effects in book.effects`);
    }
  }
};

const bookEffectsKeys = [
  'audioEffects',
  'visualEffects',
  'hardwareEffects',
] as const;

export const readBookDocument = (value: unknown): BookDocument => {
  if (!isRecord(value) || value.type !== 'book') {
    throw new Error('book.json: expected an Active Book document');
  }

  for (const keyCur of bookEffectsKeys) {
    if (Object.hasOwn(value, keyCur)) {
      throw new Error(`book.${keyCur}: declare effects in book.effects`);
    }
  }

  if (!Array.isArray(value.pages) || value.pages.length === 0) {
    throw new Error('pages: expected at least one page');
  }

  const pages: BookPage[] = [];
  const pageIds = new Set<string>();

  for (const [index, pageCur] of value.pages.entries()) {
    const path = `pages[${index}]`;

    if (!isRecord(pageCur) || typeof pageCur.id !== 'string' || !pageCur.id.trim()) {
      throw new Error(`${path}.id: expected a nonempty page ID`);
    }

    if (pageIds.has(pageCur.id)) {
      throw new Error(`${path}.id: duplicate page ID "${pageCur.id}"`);
    }

    const { document } = pageCur;

    if (!isRecord(document) || document.type !== 'doc' || !Array.isArray(document.content)) {
      throw new Error(`${path}.document: expected a page document`);
    }

    if (document.attrs !== undefined) {
      if (!isRecord(document.attrs)) {
        throw new Error(`${path}.document.attrs: expected an object`);
      }

      assertPageEffectAttributes(document.attrs, `${path}.document.attrs`);
    }

    pageIds.add(pageCur.id);

    pages.push({ id: pageCur.id, document });
  }

  const effects = validateAuthoredEffects(value.effects, [...pageIds]);

  return {
    type: 'book',
    pages,
    effects,
  };
};

export const isBookDocument = (value: unknown): value is BookDocument => {
  try {
    readBookDocument(value);

    return true;
  } catch {
    return false;
  }
};
