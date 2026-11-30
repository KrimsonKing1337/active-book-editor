import type { AuthoredAudioOptions } from '@active-book/types';

import {
  isAudioRelativeVolume,
  MAX_AUDIO_RELATIVE_VOLUME,
  MIN_AUDIO_RELATIVE_VOLUME,
} from '@active-book/core/utils/effects/audio/audioVolume';

import { isContentAssetPath } from '../content';
import { isRecord } from '../effects/utils';

const booleanOptions = [
  'loop',
  'fadeIn',
  'fadeOut',
  'waitTillTheEnd',
];

const allowedFields = new Set([
  'src',
  'type',
  'format',
  'relativeVolume',
  'autoPlay',
  'delay',
  'stopBy',
  ...booleanOptions,
]);

const isNonemptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const isNonnegativeNumber = (value: unknown): value is number => {
  if (typeof value !== 'number') {
    return false;
  }

  return Number.isFinite(value) && value >= 0;
};

const isRemoteAudioSource = (source: string): boolean => {
  if (/^data:audio\/[^,]+,.+/i.test(source)) {
    return true;
  }

  if (!/^https?:\/\//i.test(source)) {
    return false;
  }

  try {
    const url = new URL(source);

    return !!url.hostname;
  } catch {
    return false;
  }
};

export const isAudioSource = (src: string): boolean => {
  return src === '' || isContentAssetPath(src) || isRemoteAudioSource(src);
};

export function assertAudioOptions(options: unknown, address: string): asserts options is AuthoredAudioOptions {
  if (!isRecord(options)) {
    throw new Error(`${address}: expected audio options`);
  }

  for (const key of Object.keys(options)) {
    if (!allowedFields.has(key)) {
      throw new Error(`${address}.${key}: unknown audio field`);
    }
  }

  const { src } = options;

  if (src !== undefined && typeof src !== 'string') {
    throw new Error(`${address}.src: expected a string`);
  }

  if (src !== undefined && !isAudioSource(src)) {
    throw new Error(`${address}.src: expected an assets/ path, HTTP(S) URL or audio data URL`);
  }

  const {
    type,
    relativeVolume,
    autoPlay,
    format,
  } = options;

  if (type !== undefined) {
    const isValidType = type === 'bg' || type === 'music' || type === 'sfx';

    if (!isValidType) {
      throw new Error(`${address}.type: expected "bg", "music" or "sfx"`);
    }
  }

  if (relativeVolume !== undefined && !isAudioRelativeVolume(relativeVolume)) {
    const range = `${MIN_AUDIO_RELATIVE_VOLUME} to ${MAX_AUDIO_RELATIVE_VOLUME}`;

    throw new Error(`${address}.relativeVolume: expected a number from ${range}`);
  }

  if (autoPlay !== undefined) {
    const isValidAutoPlay = autoPlay === 'never' || autoPlay === 'onRangeEnter' || autoPlay === 'onPageEnter';

    if (!isValidAutoPlay) {
      throw new Error(`${address}.autoPlay: expected "never", "onRangeEnter" or "onPageEnter"`);
    }
  }

  for (const keyCur of ['delay', 'stopBy']) {
    const milliseconds = options[keyCur];

    if (milliseconds === undefined) {
      continue;
    }

    if (!isNonnegativeNumber(milliseconds)) {
      throw new Error(`${address}.${keyCur}: expected nonnegative finite milliseconds`);
    }
  }

  for (const keyCur of booleanOptions) {
    const value = options[keyCur];

    if (value === undefined) {
      continue;
    }

    if (typeof value !== 'boolean') {
      throw new Error(`${address}.${keyCur}: expected a boolean`);
    }
  }

  if (format !== undefined) {
    const errorMessage = `${address}.format: expected an array of nonempty format names`;

    if (!Array.isArray(format)) {
      throw new Error(errorMessage);
    }

    for (const formatCur of format) {
      if (!isNonemptyString(formatCur)) {
        throw new Error(errorMessage);
      }
    }
  }
}
