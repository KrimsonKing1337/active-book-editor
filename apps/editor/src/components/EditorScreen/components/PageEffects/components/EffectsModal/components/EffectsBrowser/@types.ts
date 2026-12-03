import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import type { CatalogView } from '../../@types';

export type EffectsBrowserProps = {
  effects: AuthoredEffect[];
  folders: EffectFolder[];
  pageId: string;
  pageIds: string[];
  revealFolder: string | null;
  onSelectEffect: (id: string) => void;
  onOpenView: (view: CatalogView) => void;
};
