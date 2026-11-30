import type { EffectLifetime } from '@active-book/types';

import {
  isHardwareLifetime,
  readHardwareTiming,
  type AuthoredHardwareTiming,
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
  if (!isRecord(value) || !Array.isArray(value.vibration)) {
    return [];
  }

  const vibration: VibrationEffect[] = [];

  for (const effectCur of value.vibration) {
    if (!isRecord(effectCur) || effectCur.type !== 'vibration' || !isRecord(effectCur.options)) {
      continue;
    }

    if (typeof effectCur.id !== 'string' || !effectCur.id.trim()) {
      continue;
    }

    const { lifetime } = effectCur;
    const timing = readHardwareTiming(effectCur.options);

    if (!timing || (lifetime !== undefined && !isHardwareLifetime(lifetime))) {
      continue;
    }

    const slug = typeof effectCur.slug === 'string' ? effectCur.slug : 'Новая вибрация';
    const effectLifetime = isRecord(lifetime) ? { lifetime } : {};

    vibration.push({
      id: effectCur.id,
      type: 'vibration',
      slug,
      ...effectLifetime,
      options: timing,
    });
  }

  return vibration;
};
