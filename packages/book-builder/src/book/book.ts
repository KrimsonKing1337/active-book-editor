import type { JSONContent } from '@tiptap/core';

import type {
  AuthoredEffect,
  BookTextPreset,
  EffectFolder,
} from '@active-book/types';

import { assertAudioActionTarget, validateAuthoredEffects } from '../authoredEffects';
import { type EffectTarget, assertEffectTarget } from '../authoredEffects/effectTargets';
import { visualNeedsAsset } from '../visualEffects';
import { isRecord } from '../effects/utils';

import type { TextPresetReference } from '../content/marks';
import { assertContentDocument, readTextPresets } from '../content';

import { readEffectFolders } from './effectFolders';

export type BookPage = {
  id: string;
  document: JSONContent;
};

export type BookDocument = {
  type: 'book';
  pages: BookPage[];
  effects: AuthoredEffect[];
  effectFolders: EffectFolder[];
  textPresets: BookTextPreset[];
};

type EffectReference = EffectTarget & {
  owner: 'textAction' | 'segment';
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

export const readBookDocument = (value: unknown, visitPreset?: TextPresetReference): BookDocument => {
  if (!isRecord(value)) {
    throw new Error('book.json: expected an Active Book document');
  }

  if (value.type !== 'book') {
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

  const effectReferences: EffectReference[] = [];

  const textPresets = readTextPresets(value.textPresets);
  const presetIds = new Set(textPresets.map(({ id }) => id));

  const onPreset: TextPresetReference = (id, path) => {
    if (!presetIds.has(id)) {
      throw new Error(`${path}: unknown text preset "${id}"`);
    }

    visitPreset?.(id, path);
  };

  for (const [index, pageCur] of value.pages.entries()) {
    const path = `pages[${index}]`;

    if (!isRecord(pageCur)) {
      throw new Error(`${path}: expected a page object`);
    }

    const { id, document } = pageCur;

    if (typeof id !== 'string' || !id.trim()) {
      throw new Error(`${path}.id: expected a nonempty page ID`);
    }

    if (pageIds.has(id)) {
      throw new Error(`${path}.id: duplicate page ID "${id}"`);
    }

    if (!isRecord(document)) {
      throw new Error(`${path}.document: expected a page document`);
    }

    const isPageDocument = document.type === 'doc' && Array.isArray(document.content);

    if (!isPageDocument) {
      throw new Error(`${path}.document: expected a page document`);
    }

    if (document.attrs !== undefined) {
      if (!isRecord(document.attrs)) {
        throw new Error(`${path}.document.attrs: expected an object`);
      }

      assertPageEffectAttributes(document.attrs, `${path}.document.attrs`);
    }

    assertContentDocument(document, {
      path: `${path}.document`,
      onPreset,
      onAudioAction: ({ effectId }, path) => {
        effectReferences.push({
          owner: 'textAction',
          effectId,
          pageId: id,
          path,
        });
      },
      onSegmentEffect: (effectId, path) => {
        effectReferences.push({
          owner: 'segment',
          effectId,
          pageId: id,
          path,
        });
      },
    });

    pageIds.add(id);

    pages.push({ id, document });
  }

  const effectFolders = readEffectFolders(value.effectFolders);

  const folders = effectFolders.map(({ id }) => id);
  const foldersSet = new Set(folders);

  const effects = validateAuthoredEffects(value.effects, { pages: pageIds, folders: foldersSet });

  const effectsById = new Map(
    effects.map((cur) => [cur.id, cur]),
  );

  for (const referenceCur of effectReferences) {
    const target = effectsById.get(referenceCur.effectId);

    if (referenceCur.owner === 'textAction') {
      assertAudioActionTarget(target, referenceCur);

      continue;
    }

    const effect = target?.kind === 'audio'
      ? assertAudioActionTarget(target, referenceCur)
      : assertEffectTarget(target, referenceCur);

    const autoPlay = effect.options.autoPlay ?? 'never';

    const { path } = referenceCur;

    if (autoPlay !== 'never') {
      throw new Error(`${path}: a segment requires an effect with autoplay disabled`);
    }

    if (effect.kind === 'visual' && visualNeedsAsset(effect.options)) {
      throw new Error(`${path}: visual effect "${effect.id}" has no visual source`);
    }
  }

  return {
    type: 'book',
    pages,
    effects,
    effectFolders,
    textPresets,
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
