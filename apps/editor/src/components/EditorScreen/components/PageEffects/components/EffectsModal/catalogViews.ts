import type { EffectCategory } from './catalog';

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
