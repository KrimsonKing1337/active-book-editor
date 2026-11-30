import { isRecord } from '../effects/utils';

const isFinite = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

type AssertHardwareEffectOptions = {
  address: string;
  flashlight: boolean
};

export const assertHardwareOptions = (
  options: unknown,
  effectOptions: AssertHardwareEffectOptions,
) => {
  const { address, flashlight } = effectOptions;

  if (!isRecord(options)) {
    throw new Error(`${address}: expected hardware options`);
  }

  for (const key of Object.keys(options)) {
    const isTiming = key === 'duration' || key === 'delay' || key === 'autoPlay';
    const isFeedback = flashlight && (key === 'withFrameShadow' || key === 'speed');

    if (!isTiming && !isFeedback) {
      throw new Error(`${address}.${key}: unknown hardware field`);
    }
  }

  const {
    duration,
    delay,
    autoPlay,
    withFrameShadow,
    speed,
  } = options;

  if (!isFinite(duration) || duration < 0) {
    throw new Error(`${address}.duration: expected nonnegative finite milliseconds`);
  }

  if (delay !== undefined && (!isFinite(delay) || delay < 0)) {
    throw new Error(`${address}.delay: expected nonnegative finite milliseconds`);
  }

  const validMode = autoPlay === undefined || autoPlay === 'never'
    || autoPlay === 'onRangeEnter' || autoPlay === 'onPageEnter';

  if (!validMode) {
    throw new Error(`${address}.autoPlay: invalid playback mode`);
  }

  if (withFrameShadow !== undefined && typeof withFrameShadow !== 'boolean') {
    throw new Error(`${address}.withFrameShadow: expected a boolean`);
  }

  if (speed !== undefined && (!isFinite(speed) || speed <= 0)) {
    throw new Error(`${address}.speed: expected positive finite milliseconds`);
  }
};
