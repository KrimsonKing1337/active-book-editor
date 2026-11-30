import type { EffectLifetime, FlashlightFeedback } from '@active-book/types';

import {
  type AuthoredHardwareTiming,
  isHardwareLifetime,
  readHardwareTiming,
} from '../hardware';

import { isRecord } from '../utils';

export type FlashlightOptions = AuthoredHardwareTiming & Required<FlashlightFeedback>;

export type FlashlightEffect = {
  id: string;
  type: 'flashlight';
  slug: string;
  lifetime?: EffectLifetime<string>;
  options: FlashlightOptions;
};

export const normalizeFlashlightEffects = (value: unknown): FlashlightEffect[] => {
  if (!isRecord(value) || !Array.isArray(value.flashlight)) {
    return [];
  }

  const flashlight: FlashlightEffect[] = [];

  for (const effectCur of value.flashlight) {
    if (!isRecord(effectCur) || effectCur.type !== 'flashlight' || !isRecord(effectCur.options)) {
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

    const { withFrameShadow = false, speed = 150 } = effectCur.options;

    if (typeof withFrameShadow !== 'boolean') {
      continue;
    }

    if (typeof speed !== 'number' || !Number.isFinite(speed) || speed <= 0) {
      continue;
    }

    const slug = typeof effectCur.slug === 'string' ? effectCur.slug : 'Новая вспышка';
    const effectLifetime = isRecord(lifetime) ? { lifetime } : {};

    const options = {
      ...timing,
      withFrameShadow,
      speed,
    };

    flashlight.push({
      id: effectCur.id,
      type: 'flashlight',
      slug,
      ...effectLifetime,
      options,
    });
  }

  return flashlight;
};
