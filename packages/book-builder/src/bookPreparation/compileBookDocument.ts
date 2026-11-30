import type {
  AudioEffect,
  HardwareEffect,
  VisualEffectRegistration,
} from '@active-book/types';

import { projectPageIds } from '../authoredEffects/scope';
import { effectAddress } from '../authoredEffects/validation';
import { readVisualSource } from '../authoredEffects/resources';
import {
  type BookPage,
  assertPageEffectAttributes,
  readBookDocument,
} from '../book';
import { assertContentDocument } from '../content';
import { contentAssetUrl, isContentAssetPath } from '../content/media';
import { isRecord } from '../effects/utils';
import {
  compileVisualEffect,
  getVisualComponentId,
  visualNeedsAsset,
} from '../visualEffects';

export const compilePageDocument = (
  document: unknown,
  path = 'document',
): Record<string, unknown> => {
  if (!isRecord(document) || document.type !== 'doc') {
    throw new Error(`${path}: expected an Active Book page document`);
  }

  assertContentDocument(document, path);

  if (document.attrs !== undefined) {
    if (!isRecord(document.attrs)) {
      throw new Error(`${path}.attrs: expected an object`);
    }

    assertPageEffectAttributes(document.attrs, `${path}.attrs`);
  }

  return { type: 'doc', content: document.content };
};

export type BuiltBookDocument = {
  type: 'book';
  pages: BookPage[];
  visualEffects: VisualEffectRegistration[];
  audioEffects: AudioEffect<number>[];
  hardwareEffects: HardwareEffect[];
};

export type BuildWarning = {
  effectId: string;
  name: string;
  field: string;
  message: string;
};

type DefinitionReference = {
  definitionId: string;
  field: string;
};

export const compileBook = (source: unknown) => {
  const book = readBookDocument(source);
  const orderedPageIds = book.pages.map(({ id }) => id);
  const audioEffects: AudioEffect<number>[] = [];
  const visualEffects: VisualEffectRegistration[] = [];
  const hardwareEffects: HardwareEffect[] = [];
  const warnings: BuildWarning[] = [];
  const assets = new Map<string, string>();
  const definitions: DefinitionReference[] = [];

  for (const [index, description] of book.effects.entries()) {
    const {
      id,
      name,
      pageIds,
    } = description;

    if (pageIds.length === 0) {
      continue;
    }

    const range = projectPageIds(orderedPageIds, pageIds);
    const lifetime = { type: 'range' as const, range };
    const optionAddress = `${effectAddress(description, index)}.options`;

    const warn = (field: string) => {
      warnings.push({
        effectId: id,
        name,
        field,
        message: `${field}: Ассет не выбран`,
      });
    };

    if (description.kind === 'audio') {
      let { src } = description.options;

      if (!src) {
        warn(`${optionAddress}.src`);
        continue;
      }

      if (isContentAssetPath(src)) {
        assets.set(src, `${optionAddress}.src`);
        src = contentAssetUrl(src);
      }

      audioEffects.push({
        ...description.options,
        src,
        id,
        lifetime,
      });
      continue;
    }

    if (description.kind === 'visual') {
      const source = readVisualSource(description.options, optionAddress);

      if (visualNeedsAsset(description.options)) {
        let field = `${optionAddress}.definitionId`;

        if (source) {
          field = `${optionAddress}.params.${source.media}.src`;
        }

        warn(field);
        continue;
      }

      const registration = compileVisualEffect(description, lifetime);
      const { definitionId } = registration.effect;

      if (getVisualComponentId(definitionId)) {
        definitions.push({ definitionId, field: `${optionAddress}.definitionId` });
      }

      if (source && isContentAssetPath(source.src)) {
        const { media, src } = source;
        const item = registration.effect.params[media];

        if (isRecord(item)) {
          registration.effect.params = {
            ...registration.effect.params,
            [media]: { ...item, src: contentAssetUrl(src) },
          };
        }

        assets.set(src, `${optionAddress}.params.${media}.src`);
      }

      visualEffects.push(registration);
      continue;
    }

    hardwareEffects.push({
      ...description.options,
      type: description.kind,
      id,
      lifetime,
    });
  }

  const pages = book.pages.map(({ id, document }, index) => ({
    id,
    document: compilePageDocument(document, `pages[${index}].document`),
  }));

  const document: BuiltBookDocument = {
    type: 'book',
    pages,
    audioEffects,
    visualEffects,
    hardwareEffects,
  };

  return {
    document,
    warnings,
    assets,
    definitions,
  };
};

export const compileBookDocument = (source: unknown): BuiltBookDocument => compileBook(source).document;
