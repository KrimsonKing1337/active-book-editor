import type { EffectLifetime, HardwareEffect } from '@active-book/types';

import type { BookPage } from '../book';

import {
  type FlashlightEffect,
  type VibrationEffect,
  normalizeFlashlightEffects,
  normalizeVibrationEffects,
} from '../effects';

import { isRecord } from '../effects/utils';

type CompileLifetime = {
  lifetime?: EffectLifetime<string>;
  owner: BookPage;
  position: number;
  pageCount: number;
  path: string;
};

const compileLifetime = ({
  lifetime,
  owner,
  position,
  pageCount,
  path,
}: CompileLifetime): EffectLifetime => {
  if (!lifetime) {
    return { type: 'page', page: position };
  }

  if (lifetime.type === 'page') {
    if (lifetime.page !== owner.id) {
      throw new Error(`${path}.lifetime.page: expected the owning page ID "${owner.id}"`);
    }

    return { type: 'page', page: position };
  }

  const hasOutOfBoundsRange = lifetime.range.some(({ to }) => to > pageCount);

  if (hasOutOfBoundsRange) {
    throw new Error(`${path}.lifetime.range: page position exceeds the number of pages`);
  }

  return lifetime;
};

const kinds = ['vibration', 'flashlight'] as const;

export const compileHardwareEffects = (pages: readonly BookPage[]): HardwareEffect[] => {
  const effects: HardwareEffect[] = [];
  const ids = new Set<string>();

  pages.forEach((ownerCur, index) => {
    const groups = ownerCur.document.attrs?.pageEffects;
    const path = `pages[${index}].document.attrs.pageEffects`;

    if (groups === undefined) {
      return;
    }

    if (!isRecord(groups)) {
      throw new Error(`${path}: expected grouped hardware effects`);
    }

    for (const kind of kinds) {
      const group = groups[kind];

      if (group === undefined) {
        continue;
      }

      if (!Array.isArray(group)) {
        throw new Error(`${path}.${kind}: expected an array`);
      }

      for (let effectIndex = 0; effectIndex < group.length; effectIndex++) {
        const raw: unknown = group[effectIndex];
        const effectPath = `${path}.${kind}[${effectIndex}]`;
        if (isRecord(raw)) {
          const { options } = raw;
          const hasObsoleteAutoPlay = isRecord(options) && 'playOnLoad' in options;

          if (hasObsoleteAutoPlay) {
            throw new Error(`${effectPath}.options.playOnLoad: use autoPlay`);
          }
        }

        let effect: VibrationEffect | FlashlightEffect | undefined;

        if (kind === 'flashlight') {
          [effect] = normalizeFlashlightEffects({ flashlight: [raw] });
        } else {
          [effect] = normalizeVibrationEffects({ vibration: [raw] });
        }

        if (!effect) {
          throw new Error(`${effectPath}: invalid hardware effect; check its options and lifetime`);
        }

        if (ids.has(effect.id)) {
          throw new Error(`${effectPath}.id: duplicate hardware effect ID "${effect.id}"`);
        }

        ids.add(effect.id);

        const lifetime = compileLifetime({
          lifetime: effect.lifetime,
          owner: ownerCur,
          position: index + 1,
          pageCount: pages.length,
          path: effectPath,
        });

        effects.push({
          type: effect.type,
          id: effect.id,
          ...effect.options,
          lifetime,
        });
      }
    }
  });

  return effects;
};
