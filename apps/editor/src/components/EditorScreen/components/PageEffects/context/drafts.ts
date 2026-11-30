import type { AuthoredEffect } from '@active-book/types';

import { DEFAULT_AUDIO_RELATIVE_VOLUME } from '@active-book/core/utils/effects/audio/audioVolume';

import { draftToVisual, visualToDraft } from '@active-book/book-builder/visualEffects';

import type { EditorEffectDraft } from '../@types';

export type EditableEffect = EditorEffectDraft & {
  pageIds: string[]
};
export type EffectEdit = EditorEffectDraft & {
  pageIds?: string[]
};

export const effectToDraft = (effect: AuthoredEffect): EditableEffect => {
  const {
    id,
    name,
    pageIds,
    kind,
  } = effect;

  if (kind === 'visual') {
    return {
      ...visualToDraft(effect),
      pageIds,
    };
  }

  if (kind === 'audio') {
    return {
      id,
      name,
      pageIds,
      type: kind,
      options: {
        src: '',
        type: 'sfx',
        relativeVolume: DEFAULT_AUDIO_RELATIVE_VOLUME,
        loop: false,
        autoPlay: 'never',
        delay: 0,
        stopBy: 0,
        fadeIn: false,
        fadeOut: false,
        waitTillTheEnd: false,
        ...effect.options,
      },
    };
  }

  if (kind === 'vibration') {
    return {
      id,
      name,
      pageIds,
      type: kind,
      options: {
        delay: 0,
        ...effect.options,
      },
    };
  }

  return {
    id,
    name,
    pageIds,
    type: kind,
    options: {
      delay: 0,
      withFrameShadow: false,
      speed: 150,
      ...effect.options,
    },
  };
};

export const draftToEffect = (
  draft: EditableEffect,
  previous?: AuthoredEffect,
): AuthoredEffect => {
  const {
    id,
    name,
    pageIds,
    type,
  } = draft;

  if (previous && JSON.stringify(effectToDraft(previous)) === JSON.stringify(draft)) {
    return previous;
  }

  if (type === 'background' || type === 'frame') {
    let previousVisual;

    if (previous?.kind === 'visual') {
      previousVisual = previous;
    }

    return draftToVisual({
      draft,
      pageIds,
      previous: previousVisual,
    });
  }

  if (type === 'audio') {
    return {
      id,
      name,
      pageIds,
      kind: type,
      options: draft.options,
    };
  }

  if (type === 'vibration') {
    return {
      id,
      name,
      pageIds,
      kind: type,
      options: draft.options,
    };
  }

  return {
    id,
    name,
    pageIds,
    kind: type,
    options: draft.options,
  };
};
