import type { AuthoredEffect } from '@active-book/types';

export type EffectTarget = {
  effectId: string;
  pageId: string;
  path: string;
};

export const assertEffectTarget = <Effect extends AuthoredEffect>(
  effect: Effect | undefined,
  effectTarget: EffectTarget,
): Effect => {
  const {
    effectId,
    pageId,
    path,
  } = effectTarget;

  if (!effect) {
    throw new Error(`${path}: unknown effect "${effectId}"`);
  }

  if (!effect.pageIds.includes(pageId)) {
    throw new Error(`${path}: ${effect.kind} effect "${effectId}" is not assigned to page "${pageId}"`);
  }

  return effect;
};
