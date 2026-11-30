import type {
  AuthoredVisualEffect,
  EffectLifetime,
  VisualEffectRegistration,
} from '@active-book/types';

import type { BookDocument } from '../book';

import { projectPageIds } from '../authoredEffects/scope';
import { readVisualSource } from '../authoredEffects/resources';

import { resolveVisualParams } from './drafts';
import { getVisualComponentId } from './definitions';

export const visualNeedsAsset = (options: AuthoredVisualEffect['options']): boolean => {
  const source = readVisualSource(options, 'options');

  if (source) {
    return source.src === '';
  }

  return options.params.kind === 'component' && !getVisualComponentId(options.definitionId);
};

export const compileVisualEffect = (
  description: AuthoredVisualEffect,
  lifetime: EffectLifetime,
): VisualEffectRegistration => {
  const { id, options } = description;

  return {
    effect: {
      ...options,
      id,
      params: resolveVisualParams(description),
    },
    lifetime,
  };
};

/** Editor preview uses original asset paths and the same scope projection as the Builder. */
export const compileVisualEffects = (book: BookDocument): VisualEffectRegistration[] => {
  const orderedPageIds = book.pages.map(({ id }) => id);
  const registrations: VisualEffectRegistration[] = [];

  for (const description of book.effects) {
    if (description.kind !== 'visual' || description.pageIds.length === 0) {
      continue;
    }

    if (visualNeedsAsset(description.options)) {
      continue;
    }

    const range = projectPageIds(orderedPageIds, description.pageIds);
    registrations.push(compileVisualEffect(description, { type: 'range', range }));
  }

  return registrations;
};
