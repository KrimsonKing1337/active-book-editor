import type {
  EffectAutoPlay,
  VisualDepth,
  VisualPlacement,
  VisualVisibility,
} from '@active-book/types';

import type { AudioEffect } from './audio';
import type { VibrationEffect } from './vibration';
import type { FlashlightEffect } from './flashlight';
import type { BackgroundEffect } from './background';
import type { FrameEffect } from './frame';

export type VisualLayout = {
  autoPlay?: EffectAutoPlay;
  placement?: VisualPlacement;
  depth?: VisualDepth;
  visibility?: VisualVisibility;
};

export type EditorEffect =
  | AudioEffect
  | VibrationEffect
  | FlashlightEffect
  | BackgroundEffect
  | FrameEffect;

export type PageEffects = {
  vibration?: VibrationEffect[];
  flashlight?: FlashlightEffect[];
  background?: BackgroundEffect[];
  frame?: FrameEffect[];
};
