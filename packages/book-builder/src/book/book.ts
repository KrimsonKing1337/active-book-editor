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

export const assertPageEffectAttributes = (attrs: Record<string, unknown>, path: string) => {
  for (const key of [
    'pageEffects',
    'visualEffects',
    'audioEffects',
    'hardwareEffects',
    'effects',
  ]) {
    if (Object.hasOwn(attrs, key)) {
      throw new Error(`${path}.${key}: declare effects in book.effects`);
    }
  }
};

export const readBookDocument = (value: unknown): BookDocument => {
  if (!isRecord(value) || value.type !== 'book') {
    throw new Error('book.json: expected an Active Book document');
  }

  for (const key of [
    'audioEffects',
    'visualEffects',
    'hardwareEffects',
  ]) {
    if (Object.hasOwn(value, key)) {
      throw new Error(`book.${key}: declare effects in book.effects`);
    }
  }

  if (!Array.isArray(value.pages) || value.pages.length === 0) {
    throw new Error('pages: expected at least one page');
  }

  const pages: BookPage[] = [];
  const pageIds = new Set<string>();

  for (const [index, page] of value.pages.entries()) {
    const path = `pages[${index}]`;

    if (!isRecord(page) || typeof page.id !== 'string' || !page.id.trim()) {
      throw new Error(`${path}.id: expected a nonempty page ID`);
    }

    if (pageIds.has(page.id)) {
      throw new Error(`${path}.id: duplicate page ID "${page.id}"`);
    }

    const { document } = page;

    if (!isRecord(document) || document.type !== 'doc' || !Array.isArray(document.content)) {
      throw new Error(`${path}.document: expected a page document`);
    }

    if (document.attrs !== undefined) {
      if (!isRecord(document.attrs)) {
        throw new Error(`${path}.document.attrs: expected an object`);
      }

      assertPageEffectAttributes(document.attrs, `${path}.document.attrs`);
    }

    pageIds.add(page.id);
    pages.push({ id: page.id, document });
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
