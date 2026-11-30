import type {
  AudioOptions,
  BackgroundEffectKind,
  FrameEffectKind,
} from '@active-book/book-builder/effects';

import type { BookProject } from '@project/@types';

import type { EditorEffectDraft } from '../../@types';
import type { EditableEffect } from '../../context/drafts';

export type EffectsModalProps = {
  effects: EditorEffectDraft[];
  project: BookProject | null;
  selectedEffect: EditableEffect | null;
  showAllEffects: boolean;

  onShowAllEffects: (show: boolean) => void;
  onUpdateScope: (pageIds: string[]) => void;

  onClose: () => void;
  onBack: () => void;
  onAddAudio: (type: AudioOptions['type']) => void;
  onAddVibration: () => void;
  onAddFlashlight: () => void;
  onAddBackground: (kind: BackgroundEffectKind) => void;
  onAddFrame: (kind: FrameEffectKind) => void;
  onSelectEffect: (id: string) => void;
  onUpdateEffect: (previousId: string, effect: EditorEffectDraft) => void;
  onDuplicateEffect: () => void;
  onDeleteEffect: () => void;
  onBeforeCollapse: () => Promise<boolean>;
  isSavingStyles: boolean;
  styleSaveError: string;
};
