import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import type { CatalogView, EffectCategory } from '../../@types';

export type EffectsBrowserProps = {
  effects: AuthoredEffect[];
  folders: EffectFolder[];
  pageId: string;
  pageIds: string[];
  revealFolder: string | null;
  onSelectEffect: (id: string) => void;
  onOpenView: (view: CatalogView) => void;
};

export type OpenViewArgs =
  | {
    kind: 'createEffect';
    category: EffectCategory;
  }
  | {
    kind: Exclude<CatalogView['kind'], 'createEffect'>
  };
