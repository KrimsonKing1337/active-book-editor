import type { BookProject } from '@project/@types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';


import type { EditorEffectDraft } from '../../@types';
import type { EditableEffect } from '../../context/drafts';

import type { EffectCategory } from './catalog';

export type EffectsModalProps = {
  catalog: CatalogAccess;
  pageId: string;
  project: BookProject | null;
  selectedEffect: EditableEffect | null;
  isSavingStyles: boolean;
  styleSaveError: string;

  onClose: () => void;
  onBack: () => void;
  onAddEffect: (definition: {
    category: EffectCategory;
    kind: string;
    folderId?: string
  }) => boolean;
  onSelectEffect: (id: string) => void;
  onUpdateEffect: (previousId: string, effect: EditorEffectDraft) => void;
  onDuplicateEffect: () => void;
  onDeleteEffect: () => void;
  onBeforeCollapse: () => Promise<boolean>;
};
