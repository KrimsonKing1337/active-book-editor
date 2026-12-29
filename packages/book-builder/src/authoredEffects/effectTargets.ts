import type { AuthoredEffect } from '@active-book/types';

export type EffectTarget = {
  effectId: string;
  pageId: string;
  path: string;
};

export const assertEffectTarget = <Effect extends AuthoredEffect>(
  effect: Effect | undefined,
  {
    effectId,
    pageId,
    path,
  }: EffectTarget,
): Effect => {
  if (!effect) {
    throw new Error(`${path}: unknown effect "${effectId}"`);
  }

  if (!effect.pageIds.includes(pageId)) {
    throw new Error(`${path}: ${effect.kind} effect "${effectId}" is not assigned to page "${pageId}"`);
  }

  return effect;
};
