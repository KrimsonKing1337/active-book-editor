import type { HardwareTiming } from '@active-book/types';

export type VibrationOptions = HardwareTiming & {
  delay: number
};

export type VibrationEffect = {
  id: string;
  type: 'vibration';
  name: string;
  options: VibrationOptions;
};
