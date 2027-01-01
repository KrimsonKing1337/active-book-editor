import type {
  AudioEffect,
  HardwareEffect,
  VisualEffectRegistration,
} from '@active-book/types';

import {
  projectPageIds,
  getEffectAddress,
  readVisualSource,
} from '../authoredEffects';

import {
  type BookPage,
  assertPageEffectAttributes,
  readBookDocument,
} from '../book';

import {
  type TextPresetStyles,
  assertContentDocument,
  contentAssetUrl,
  isContentAssetPath,
} from '../content';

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

  const referencedWindows = new Set<string>();

  const onWindowReference = (id: string) => referencedWindows.add(id);

  assertContentDocument(document, { path, onWindowReference });

  if (document.attrs !== undefined) {
    if (!isRecord(document.attrs)) {
      throw new Error(`${path}.attrs: expected an object`);
    }

    assertPageEffectAttributes(document.attrs, `${path}.attrs`);
  }

  const content: typeof document.content = [];
  let segmentNumber = 0;

  for (const nodeCur of document.content) {
    if (nodeCur.type === 'storyWindow' && !referencedWindows.has(nodeCur.attrs.id)) {
      continue;
    }

    if (nodeCur.type === 'segment') {
      segmentNumber += 1;

      const attrs = {
        ...nodeCur.attrs,
        label: `Выбрать сегмент ${segmentNumber}`,
      };

      content.push({
        ...nodeCur,
        attrs,
      });

      continue;
    }

    content.push(nodeCur);
  }

  return { type: 'doc', content };
};

export type BuiltBookDocument = {
  type: 'book';
  pages: BookPage[];
  visualEffects: VisualEffectRegistration[];
  audioEffects: AudioEffect<number>[];
  hardwareEffects: HardwareEffect[];
  textStyles: TextPresetStyles;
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

export type CompiledBook = {
  document: BuiltBookDocument;
  warnings: BuildWarning[];
  assets: Map<string, string>;
  definitions: DefinitionReference[];
};

export const compileBook = (source: unknown): CompiledBook => {
  const usedPresets = new Set<string>();

  const book = readBookDocument(source, (id) => {
    usedPresets.add(id);
  });

  const audioEffects: AudioEffect<number>[] = [];
  const visualEffects: VisualEffectRegistration[] = [];
  const hardwareEffects: HardwareEffect[] = [];
  const warnings: BuildWarning[] = [];
  const assets = new Map<string, string>();
  const definitions: DefinitionReference[] = [];

  const orderedPageIds = book.pages.map(({ id }) => id);

  for (const [index, descriptionCur] of book.effects.entries()) {
    const {
      id,
      name,
      pageIds,
    } = descriptionCur;

    if (pageIds.length === 0) {
      continue;
    }

    const type = 'range' as const;
    const range = projectPageIds(orderedPageIds, pageIds);

    const lifetime = { type, range };

    const effectAddress = getEffectAddress(descriptionCur, index);
    const optionAddress = `${effectAddress}.options`;

    const warn = (field: string) => {
      const message = `${field}: Ассет не выбран`;

      warnings.push({
        effectId: id,
        name,
        field,
        message,
      });
    };

    if (descriptionCur.kind === 'audio') {
      let { src } = descriptionCur.options;

      if (!src) {
        warn(`${optionAddress}.src`);

        continue;
      }

      if (isContentAssetPath(src)) {
        assets.set(src, `${optionAddress}.src`);

        src = contentAssetUrl(src);
      }

      audioEffects.push({
        ...descriptionCur.options,
        src,
        id,
        lifetime,
      });

      continue;
    }

    if (descriptionCur.kind === 'visual') {
      const mediaSource = readVisualSource(descriptionCur.options, optionAddress);

      if (visualNeedsAsset(descriptionCur.options)) {
        let field = `${optionAddress}.definitionId`;

        if (mediaSource) {
          field = `${optionAddress}.params.${mediaSource.media}.src`;
        }

        warn(field);

        continue;
      }

      const registration = compileVisualEffect(descriptionCur, lifetime);
      const { definitionId } = registration.effect;

      const componentId = getVisualComponentId(definitionId);

      if (componentId) {
        const field = `${optionAddress}.definitionId`;

        definitions.push({ definitionId, field });
      }

      const hasLocalMedia = mediaSource && isContentAssetPath(mediaSource.src);

      if (hasLocalMedia) {
        const { media, src } = mediaSource;

        const item = registration.effect.params[media];

        if (isRecord(item)) {
          const runtimeSource = contentAssetUrl(src);

          const mediaOptions = {
            ...item,
            src: runtimeSource,
          };

          registration.effect.params = {
            ...registration.effect.params,
            [media]: mediaOptions,
          };
        }

        assets.set(src, `${optionAddress}.params.${media}.src`);
      }

      visualEffects.push(registration);

      continue;
    }

    hardwareEffects.push({
      ...descriptionCur.options,
      type: descriptionCur.kind,
      id,
      lifetime,
    });
  }

  const pages = book.pages.map((pageCur, index) => {
    const { id, document } = pageCur;

    const compiledDocument = compilePageDocument(document, `pages[${index}].document`);

    return {
      id,
      document: compiledDocument,
    };
  });

  const textStylesEntries = book.textPresets
    .filter(({ id }) => usedPresets.has(id))
    .map(({ id, style }) => [id, style]);

  const textStyles = Object.fromEntries(textStylesEntries);

  const document: BuiltBookDocument = {
    type: 'book',
    pages,
    audioEffects,
    visualEffects,
    hardwareEffects,
    textStyles,
  };

  return {
    document,
    warnings,
    assets,
    definitions,
  };
};

export const compileBookDocument = (source: unknown): BuiltBookDocument => {
  const compiledBook = compileBook(source);

  return compiledBook.document;
};
