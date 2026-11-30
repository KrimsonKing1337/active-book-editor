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

  for (const effect of value.vibration) {
    if (!isRecord(effect) || effect.type !== 'vibration' || !isRecord(effect.options)) {
      continue;
    }

    if (typeof effect.id !== 'string' || !effect.id.trim()) {
      continue;
    }

    const { lifetime } = effect;
    const timing = readHardwareTiming(effect.options);

    if (!timing || (lifetime !== undefined && !isHardwareLifetime(lifetime))) {
      continue;
    }

    vibration.push({
      id: effect.id,
      type: 'vibration',
      slug: typeof effect.slug === 'string' ? effect.slug : 'Новая вибрация',
      ...(lifetime && { lifetime }),
      options: timing,
    });
  }

  return vibration;
};
