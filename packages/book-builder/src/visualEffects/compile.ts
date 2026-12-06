import type {
  AuthoredVisualEffect,
  EffectLifetime,
  VisualEffectRegistration,
} from '@active-book/types';

import type { BookDocument } from '../book';
// The authoredEffects barrel also exports validation.ts, which depends on visualEffects.
import { readVisualSource } from '../authoredEffects/resources';
// Use the scope module directly for the same reason.
import { projectPageIds } from '../authoredEffects/scope';

import { resolveVisualParams } from './drafts';
import { getVisualComponentId } from './definitions';

export const visualNeedsAsset = (options: AuthoredVisualEffect['options']): boolean => {
  const source = readVisualSource(options, 'options');

  if (source) {
    return source.src === '';
  }

  if (options.params.kind !== 'component') {
    return false;
  }

  const componentId = getVisualComponentId(options.definitionId);

  return !componentId;
};

export const compileVisualEffect = (
  description: AuthoredVisualEffect,
  lifetime: EffectLifetime,
): VisualEffectRegistration => {
  const { id, options } = description;

  const params = resolveVisualParams(description);

  return {
    effect: {
      ...options,
      id,
      params,
    },
    lifetime,
  };
};

/** Editor preview uses original asset paths and the same scope projection as the Builder. */
export const compileVisualEffects = (book: BookDocument): VisualEffectRegistration[] => {
  const orderedPageIds = book.pages.map(({ id }) => id);
  const registrations: VisualEffectRegistration[] = [];

  for (const descriptionCur of book.effects) {
    const {
      kind,
      pageIds,
      options,
    } = descriptionCur;

    if (kind !== 'visual' || pageIds.length === 0) {
      continue;
    }

    if (visualNeedsAsset(options)) {
      continue;
    }

    const range = projectPageIds(orderedPageIds, pageIds);

    registrations.push(compileVisualEffect(descriptionCur, { type: 'range', range }));
  }

  return registrations;
};
