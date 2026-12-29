import type { AuthoredAudioEffect, AuthoredEffect } from '@active-book/types';

import { type EffectTarget, assertEffectTarget } from './effectTargets';

export const isAudioActionTarget = (
  effect: AuthoredEffect,
  pageId: string,
): effect is AuthoredAudioEffect => {
  if (effect.kind !== 'audio' || !effect.options.src) {
    return false;
  }

  return effect.pageIds.includes(pageId);
};

export const assertAudioActionTarget = (
  effect: AuthoredEffect | undefined,
  target: EffectTarget,
): AuthoredAudioEffect => {
  const { path, effectId } = target;

  if (effect && effect.kind !== 'audio') {
    throw new Error(`${path}: effect "${effectId}" is not an audio effect`);
  }

  const audio = assertEffectTarget(effect, target);

  if (!audio.options.src) {
    throw new Error(`${path}: audio effect "${effectId}" has no audio source`);
  }

  return audio;
};
