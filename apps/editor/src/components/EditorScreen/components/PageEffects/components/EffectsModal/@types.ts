import type { ReactNode, RefObject } from 'react';

import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import type { BookProject } from '@project/@types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import type {
  CreateEffectChoice,
  CreateEffectCommand,
  EditorEffectDraft,
} from '../../@types';
import type { EditableEffect } from '../../context/drafts';

export type EffectsModalProps = {
  openerRef: RefObject<HTMLButtonElement | null>;
  catalog: CatalogAccess;
  pageId: string;
  project: BookProject | null;
  selectedEffect: EditableEffect | null;
  isSavingStyles: boolean;
  styleSaveError: string;
  previewScope: string;
  isIsolated: boolean;

  onClose: () => void;
  onOpenPreview: () => void;
  onReturnToPage: () => void;
  onBack: () => void;
  onAddEffect: (command: CreateEffectCommand) => boolean;
  onSelectEffect: (id: string) => void;
  onUpdateEffect: (previousId: string, effect: EditorEffectDraft) => void;
  onDuplicateEffect: () => void;
  onDeleteEffect: () => void;
  onBeforeCollapse: () => Promise<boolean>;
};

export type EffectCategory = EditorEffectDraft['type'];

type EffectGroup<Choice extends CreateEffectChoice> = {
  choice: Choice;
  addLabel: string;
};

export type EffectCategoryDefinition = {
  [Category in EffectCategory]: {
    value: Category;
    label: string;
    groups: EffectGroup<Extract<CreateEffectChoice, {
      category: Category;
    }>>[];
  };
}[EffectCategory];

export type SortDirection = 'ascending' | 'descending';

export type CatalogFilters = {
  query: string;
  type: EffectCategory | '';
  onlyCurrentPage: boolean;
  direction: SortDirection;
};

export type CatalogInput = {
  folders: readonly EffectFolder[];
  effects: readonly AuthoredEffect[];
  pageId: string;
  filters: CatalogFilters;
};

export type CatalogView =
  | {
    kind: 'createEffect';
    category: EffectCategory;
    folderId?: string
  }
  | {
    kind: 'folderName';
    folderId?: string
  }
  | {
    kind: 'folderScope';
    folderId: string
  }
  | {
    kind: 'folderRemoval';
    folderId: string
  };

export type ScopeMode = 'append' | 'replace';

export type FolderScope = {
  folderId: string;
  pageIds: string[];
  mode: ScopeMode;
};

export type SettingsActivationIdentity = {
  effectId: string | undefined;
  scope: string;
  isCollapsed: boolean;
};

export type ScopeDraft = {
  value: string;
  order: string;
};

export type PanelGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PanelBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type Position = {
  x: number;
  y: number;
};

type ContentParamsEffectsModalPicked = Pick<
  EffectsModalProps,
  | 'project'
  | 'selectedEffect'
  | 'onUpdateEffect'
  | 'onDuplicateEffect'
  | 'onDeleteEffect'
>;

export type ContentParams = ContentParamsEffectsModalPicked & {
  assignmentControls?: ReactNode;
  onLoadingChange: (loading: boolean, message?: string) => void;
};

export type ModalContent = {
  title: string;
  description: string;
  notice: string;
  content: ReactNode;
};
