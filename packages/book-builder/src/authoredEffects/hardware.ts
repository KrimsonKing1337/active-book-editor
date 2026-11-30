import { isRecord } from '../effects/utils';

const isNonnegativeNumber = (value: unknown): value is number => {
  if (typeof value !== 'number') {
    return false;
  }

  return Number.isFinite(value) && value >= 0;
};

const isPositiveNumber = (value: unknown): value is number => {
  if (typeof value !== 'number') {
    return false;
  }

  return Number.isFinite(value) && value > 0;
};

type AssertHardwareEffectOptions = {
  address: string;
  flashlight: boolean;
};

export const assertHardwareOptions = (
  options: unknown,
  effectOptions: AssertHardwareEffectOptions,
) => {
  const { address, flashlight } = effectOptions;

  if (!isRecord(options)) {
    throw new Error(`${address}: expected hardware options`);
  }

  for (const keyCur of Object.keys(options)) {
    const isTiming = keyCur === 'duration' || keyCur === 'delay' || keyCur === 'autoPlay';
    const isFeedback = keyCur === 'withFrameShadow' || keyCur === 'speed';
    const isAllowedFeedback = flashlight && isFeedback;

    if (!isTiming && !isAllowedFeedback) {
      throw new Error(`${address}.${keyCur}: unknown hardware field`);
    }
  }

  const {
    duration,
    delay,
    autoPlay,
    withFrameShadow,
    speed,
  } = options;

  if (!isNonnegativeNumber(duration)) {
    throw new Error(`${address}.duration: expected nonnegative finite milliseconds`);
  }

  const hasValidDelay = delay === undefined || isNonnegativeNumber(delay);

  if (!hasValidDelay) {
    throw new Error(`${address}.delay: expected nonnegative finite milliseconds`);
  }

  const hasValidAutoPlay = autoPlay === undefined
    || autoPlay === 'never'
    || autoPlay === 'onRangeEnter'
    || autoPlay === 'onPageEnter';

  if (!hasValidAutoPlay) {
    throw new Error(`${address}.autoPlay: invalid playback mode`);
  }

  if (withFrameShadow !== undefined && typeof withFrameShadow !== 'boolean') {
    throw new Error(`${address}.withFrameShadow: expected a boolean`);
  }

  const hasValidSpeed = speed === undefined || isPositiveNumber(speed);

  if (!hasValidSpeed) {
    throw new Error(`${address}.speed: expected positive finite milliseconds`);
  }
};
