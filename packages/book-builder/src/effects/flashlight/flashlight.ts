import type { EffectLifetime, FlashlightFeedback } from '@active-book/types';

import {
  isHardwareLifetime,
  readHardwareTiming,
  type AuthoredHardwareTiming,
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

  for (const effect of value.flashlight) {
    if (!isRecord(effect) || effect.type !== 'flashlight' || !isRecord(effect.options)) {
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

    const { withFrameShadow = false, speed = 150 } = effect.options;

    if (typeof withFrameShadow !== 'boolean') {
      continue;
    }

    if (typeof speed !== 'number' || !Number.isFinite(speed) || speed <= 0) {
      continue;
    }

    flashlight.push({
      id: effect.id,
      type: 'flashlight',
      slug: typeof effect.slug === 'string' ? effect.slug : 'Новая вспышка',
      ...(lifetime && { lifetime }),
      options: {
        ...timing,
        withFrameShadow,
        speed,
      },
    });
  }

  return flashlight;
};
