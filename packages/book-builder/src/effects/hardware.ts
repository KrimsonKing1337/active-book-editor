import type {
  EffectLifetime,
  HardwareTiming,
  PageRange,
} from '@active-book/types';

import { isRecord } from './utils';

export type AuthoredHardwareTiming = HardwareTiming & {
  delay: number;
};

export const readHardwareTiming = (
  value: Record<string, unknown>,
): AuthoredHardwareTiming | undefined => {
  const {
    duration,
    delay = 0,
    autoPlay = 'never',
  } = value;

  if ('playOnLoad' in value) {
    return;
  }

  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
    return;
  }

  if (typeof delay !== 'number' || !Number.isFinite(delay) || delay < 0) {
    return;
  }

  const validMode = autoPlay === 'never' || autoPlay === 'onRangeEnter' || autoPlay === 'onPageEnter';

  if (validMode) {
    return {
      duration,
      delay,
      autoPlay,
    };
  }
};

const isPageRange = (value: unknown): value is PageRange => {
  if (!isRecord(value)) {
    return false;
  }

  const { from, to } = value;

  if (typeof from !== 'number' || typeof to !== 'number') {
    return false;
  }

  return Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from;
};

export const isHardwareLifetime = (value: unknown): value is EffectLifetime<string> => {
  if (!isRecord(value)) {
    return false;
  }

  if (value.type === 'page') {
    return typeof value.page === 'string' && value.page.trim().length > 0;
  }

  if (value.type !== 'range' || !Array.isArray(value.range) || value.range.length === 0) {
    return false;
  }

  for (const rangeCur of value.range) {
    if (!isPageRange(rangeCur)) {
      return false;
    }
  }

  return true;
};
