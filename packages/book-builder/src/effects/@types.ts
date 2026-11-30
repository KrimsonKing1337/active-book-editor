import type {
  EffectAutoPlay,
  VisualDepth,
  VisualPlacement,
  VisualVisibility,
} from '@active-book/types';

import type { AudioEffect } from './audio';
import type { BuiltVibrationEffect, VibrationEffect } from './vibration';
import type { BuiltFlashlightEffect, FlashlightEffect } from './flashlight';
import type { BackgroundEffect, BuiltBackgroundEffect } from './background';
import type { FrameEffect, BuiltFrameEffect } from './frame';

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

export type BuiltEffect =
  | BuiltVibrationEffect
  | BuiltFlashlightEffect
  | BuiltBackgroundEffect
  | BuiltFrameEffect;

export type BuiltPageEffects = {
  vibration?: BuiltVibrationEffect[];
  flashlight?: BuiltFlashlightEffect[];
  background?: BuiltBackgroundEffect[];
  frame?: BuiltFrameEffect[];
};
