import type { AuthoredAudioEffect, AuthoredEffect } from '@active-book/types';

export const isAudioActionTarget = (effect: AuthoredEffect, pageId: string): effect is AuthoredAudioEffect => {
  return effect.kind === 'audio' && !!effect.options.src && effect.pageIds.includes(pageId);
};

type AudioActionTarget = {
  effectId: string;
  pageId: string;
  path: string;
};

export const assertAudioActionTarget = (
  effect: AuthoredEffect | undefined,
  {
    effectId,
    pageId,
    path,
  }: AudioActionTarget,
): void => {
  if (!effect) {
    throw new Error(`${path}: unknown effect "${effectId}"`);
  }

  if (effect.kind !== 'audio') {
    throw new Error(`${path}: effect "${effectId}" is not an audio effect`);
  }

  if (!effect.pageIds.includes(pageId)) {
    throw new Error(`${path}: audio effect "${effectId}" is not assigned to page "${pageId}"`);
  }

  if (!effect.options.src) {
    throw new Error(`${path}: audio effect "${effectId}" has no audio source`);
  }
};
