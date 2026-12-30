import type { AuthoredEffect } from '@active-book/types';

import { visualNeedsAsset } from '../visualEffects/compile';

import type { EffectTarget } from './effectTargets';

export const getSegmentEffectIssue = (
  effect: AuthoredEffect | undefined,
  pageId: string,
) => {
  if (!effect) {
    return 'missing';
  }

  if (!effect.pageIds.includes(pageId)) {
    return 'scope';
  }

  if (effect.options.autoPlay && effect.options.autoPlay !== 'never') {
    return 'autoplay';
  }

  if (effect.kind === 'audio' && !effect.options.src) {
    return 'audioSource';
  }

  if (effect.kind === 'visual' && visualNeedsAsset(effect.options)) {
    return 'visualSource';
  }

  return null;
};

export const assertSegmentEffectTarget = (
  effect: AuthoredEffect | undefined,
  target: EffectTarget,
) => {
  const {
    effectId,
    pageId,
    path,
  } = target;

  const segmentEffectIssue = getSegmentEffectIssue(effect, pageId);

  switch (segmentEffectIssue) {
    case 'missing':
      throw new Error(`${path}: unknown effect "${effectId}"`);
    case 'scope':
      throw new Error(`${path}: ${effect?.kind} effect "${effectId}" is not assigned to page "${pageId}"`);
    case 'autoplay':
      throw new Error(`${path}: a segment requires an effect with autoplay disabled`);
    case 'audioSource':
      throw new Error(`${path}: audio effect "${effectId}" has no audio source`);
    case 'visualSource':
      throw new Error(`${path}: visual effect "${effectId}" has no visual source`);
  }
};
