import type {
  AudioEffect,
  HardwareEffect,
  VisualEffectRegistration,
} from '@active-book/types';

import { compileVisualEffects } from '../visualEffects';

import type { BookDocument } from '../book';

import { isBookStructure } from '../book';
import { compileAudioEffects } from '../audioEffects';
import { hasPageAudio } from '../audioEffects/validation';
import { assertContentDocument } from '../content';

import { isRecord } from '../effects/utils';

import { compileHardwareEffects } from './compileHardwareEffects';

export const compilePageDocument = (
  document: unknown,
  path = 'document',
): Record<string, unknown> => {
  if (!isRecord(document) || document.type !== 'doc') {
    throw new Error('book.json must contain an Active Book document');
  }

  assertContentDocument(document, path);

  const attributes = isRecord(document.attrs) ? document.attrs : {};

  if (hasPageAudio(attributes)) {
    throw new Error(`${path}.attrs: declare audio in the book-level audioEffects array`);
  }

  const builtAttributes = { ...attributes };
  delete builtAttributes.visualEffects;

  delete builtAttributes.pageEffects;

  return { ...document, attrs: builtAttributes };
};

export type BuiltBookDocument = Omit<BookDocument, 'visualEffects' | 'audioEffects'> & {
  visualEffects: VisualEffectRegistration[];
  audioEffects: AudioEffect<number>[];
  hardwareEffects: HardwareEffect[];
};

export const compileBookDocument = (
  book: unknown,
  audioAssets?: Set<string>,
): BuiltBookDocument => {
  if (!isBookStructure(book)) {
    throw new Error('book.json must contain a nonempty book with unique page IDs and valid positional ranges');
  }

  const pages = book.pages.map((pageCur, index) => {
    const document = compilePageDocument(pageCur.document, `pages[${index}].document`);

    return {
      ...pageCur,
      document,
    };
  });

  const visualEffects = compileVisualEffects(book);
  const audioEffects = compileAudioEffects(book, audioAssets);
  const hardwareEffects = compileHardwareEffects(book.pages);

  return {
    ...book,
    pages,
    visualEffects,
    audioEffects,
    hardwareEffects,
  };
};
