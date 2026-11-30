import type {
  EffectLifetime,
  HardwareTiming,
  PageRange,
} from '@active-book/types';

import { isRecord } from './utils';

export type AuthoredHardwareTiming = HardwareTiming & {
  delay: number;
};

const isNonnegativeNumber = (value: unknown): value is number => {
  if (typeof value !== 'number') {
    return false;
  }

  return Number.isFinite(value) && value >= 0;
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

  const hasValidDuration = isNonnegativeNumber(duration);
  const hasValidDelay = isNonnegativeNumber(delay);

  if (!hasValidDuration || !hasValidDelay) {
    return;
  }

  const isValidMode = autoPlay === 'never' || autoPlay === 'onRangeEnter' || autoPlay === 'onPageEnter';

  if (!isValidMode) {
    return;
  }

  return {
    duration,
    delay,
    autoPlay,
  };
};

const isPageRange = (value: unknown): value is PageRange => {
  if (!isRecord(value)) {
    return false;
  }

  const { from, to } = value;

  if (typeof from !== 'number' || typeof to !== 'number') {
    return false;
  }

  const hasIntegerBounds = Number.isInteger(from) && Number.isInteger(to);

  if (!hasIntegerBounds) {
    return false;
  }

  return from >= 1 && to >= from;
};

export const isHardwareLifetime = (value: unknown): value is EffectLifetime<string> => {
  if (!isRecord(value)) {
    return false;
  }

  if (value.type === 'page') {
    const { page } = value;

    if (typeof page !== 'string') {
      return false;
    }

    return page.trim().length > 0;
  }

  if (value.type !== 'range') {
    return false;
  }

  const { range } = value;

  if (!Array.isArray(range) || range.length === 0) {
    return false;
  }

  for (const rangeCur of range) {
    if (!isPageRange(rangeCur)) {
      return false;
    }
  }

  return true;
};
