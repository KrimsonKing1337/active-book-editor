import type { EffectLifetime } from '@active-book/types';

import {
  type AuthoredHardwareTiming,
  isHardwareLifetime,
  readHardwareTiming,
} from '../hardware';

import { isRecord } from '../utils';

export type VibrationOptions = AuthoredHardwareTiming;

export type VibrationEffect = {
  id: string;
  type: 'vibration';
  slug: string;
  lifetime?: EffectLifetime<string>;
  options: VibrationOptions;
};

export const normalizeVibrationEffects = (value: unknown): VibrationEffect[] => {
  if (!isRecord(value)) {
    return [];
  }

  const rawEffects = value.vibration;

  if (!Array.isArray(rawEffects)) {
    return [];
  }

  const vibration: VibrationEffect[] = [];

  for (const effectCur of rawEffects) {
    if (!isRecord(effectCur)) {
      continue;
    }

    const {
      id,
      type,
      options: rawOptions,
      lifetime,
    } = effectCur;

    if (type !== 'vibration' || !isRecord(rawOptions)) {
      continue;
    }

    if (typeof id !== 'string' || !id.trim()) {
      continue;
    }

    const timing = readHardwareTiming(rawOptions);

    if (!timing) {
      continue;
    }

    let effectLifetime: EffectLifetime<string> | undefined;

    if (lifetime !== undefined) {
      const isValidLifetime = isHardwareLifetime(lifetime);

      if (!isValidLifetime) {
        continue;
      }

      effectLifetime = lifetime;
    }

    let slug = 'Новая вибрация';

    if (typeof effectCur.slug === 'string') {
      slug = effectCur.slug;
    }

    const normalizedEffect: VibrationEffect = {
      id,
      type: 'vibration',
      slug,
      options: timing,
    };

    if (effectLifetime !== undefined) {
      normalizedEffect.lifetime = effectLifetime;
    }

    vibration.push(normalizedEffect);
  }

  return vibration;
};
