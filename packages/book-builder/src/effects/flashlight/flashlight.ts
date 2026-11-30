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
  if (!isRecord(value)) {
    return [];
  }

  const rawEffects = value.flashlight;

  if (!Array.isArray(rawEffects)) {
    return [];
  }

  const flashlight: FlashlightEffect[] = [];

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

    if (type !== 'flashlight' || !isRecord(rawOptions)) {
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

    const { withFrameShadow = false, speed = 150 } = rawOptions;

    if (typeof withFrameShadow !== 'boolean') {
      continue;
    }

    if (typeof speed !== 'number') {
      continue;
    }

    const hasValidSpeed = Number.isFinite(speed) && speed > 0;

    if (!hasValidSpeed) {
      continue;
    }

    let slug = 'Новая вспышка';

    if (typeof effectCur.slug === 'string') {
      slug = effectCur.slug;
    }

    const options = {
      ...timing,
      withFrameShadow,
      speed,
    };

    const normalizedEffect: FlashlightEffect = {
      id,
      type: 'flashlight',
      slug,
      options,
    };

    if (effectLifetime !== undefined) {
      normalizedEffect.lifetime = effectLifetime;
    }

    flashlight.push(normalizedEffect);
  }

  return flashlight;
};
