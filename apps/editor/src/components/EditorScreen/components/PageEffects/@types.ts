import type {
  AudioEffect,
  BackgroundEffectKind,
  FlashlightEffect,
  FrameEffectKind,
  VibrationEffect,
} from '@active-book/book-builder/effects';

export type {
  AudioEffect as AudioEffectDraft,
  AudioOptions,
  EditorEffect as EditorEffectDraft,
  VibrationEffect as VibrationEffectDraft,
  VibrationOptions,
  FlashlightEffect as FlashlightEffectDraft,
  FlashlightOptions,
  BackgroundEffect as BackgroundEffectDraft,
  BackgroundOptions,
  BackgroundEffectKind,
  FrameEffect as FrameEffectDraft,
  FrameOptions,
  FrameEffectKind,
} from '@active-book/book-builder/effects';

export type OptionUpdater<T> = <K extends keyof T>(name: K, value: T[K]) => void;

export type CreateEffectChoice =
  | {
    category: 'audio';
    kind: AudioEffect['options']['type'];
  }
  | {
    category: 'background';
    kind: BackgroundEffectKind;
  }
  | {
    category: 'frame';
    kind: FrameEffectKind;
  }
  | {
    category: 'vibration';
    kind: VibrationEffect['type'];
  }
  | {
    category: 'flashlight';
    kind: FlashlightEffect['type'];
  };

export type CreateEffectCommand = CreateEffectChoice & {
  folderId?: string;
};
