import type { CreateEffectCommand } from '@components/EditorScreen/components/PageEffects/@types';
import type { EffectCategoryDefinition }
  from '@components/EditorScreen/components/PageEffects/components/EffectsModal/@types';

type FrameWithMusic = {
  category: 'frame';
  kind: 'music';
};

type FrameCategoryWithAudioChoice = {
  value: 'frame';
  label: string;
  groups: {
    choice: {
      category: 'audio';
      kind: 'music';
    };
    addLabel: string;
  }[];
};

type CheckCreateCommand<Command extends CreateEffectCommand> = Command;
type CheckCategoryDefinition<Definition extends EffectCategoryDefinition> = Definition;

// @ts-expect-error Music is an audio kind and cannot be passed to the frame factory.
export type InvalidCreateCommand = CheckCreateCommand<FrameWithMusic>;

// @ts-expect-error A valid audio choice still cannot be declared under the frame category.
export type InvalidMenuDefinition = CheckCategoryDefinition<FrameCategoryWithAudioChoice>;
