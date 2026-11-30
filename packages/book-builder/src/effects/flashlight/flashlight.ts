import type { FlashlightFeedback } from '@active-book/types';

import type { VibrationOptions } from '../vibration';

export type FlashlightOptions = VibrationOptions & Required<FlashlightFeedback>;

export type FlashlightEffect = {
  id: string;
  type: 'flashlight';
  name: string;
  options: FlashlightOptions;
};
