import type { AuthoredEffect } from '@active-book/types';

import type { BookDocument } from '@active-book/book-builder/book';

export type CatalogData = Pick<BookDocument, 'effectFolders' | 'effects'>;

export type CatalogSnapshot = CatalogData & {
  revision: number;
  pageIds: string[];
};

export type CatalogAccess = CatalogData & {
  read: () => CatalogSnapshot | null;
  write: (next: CatalogData, revision: number) => boolean;
};

export const assignEffectFolder = (effect: AuthoredEffect, folderId: string | undefined): AuthoredEffect => {
  if (effect.folderId === folderId) {
    return effect;
  }

  if (folderId) {
    return { ...effect, folderId };
  }

  const { folderId: _folder, ...root } = effect;

  return root;
};

const replaceCatalogEffect = (snapshot: CatalogSnapshot, replacement: AuthoredEffect): CatalogData => {
  const effects = snapshot.effects.map((effect) => {
    if (effect.id === replacement.id) {
      return replacement;
    }

    return effect;
  });

  return { effects, effectFolders: snapshot.effectFolders };
};

export const moveEffectToFolder = (
  snapshot: CatalogSnapshot,
  { effectId, folderId }: {
    effectId: string;
    folderId: string | undefined;
  },
): CatalogData | null => {
  const effect = snapshot.effects.find(({ id }) => id === effectId);
  if (!effect || effect.folderId === folderId) {
    return null;
  }

  if (folderId) {
    const folderExists = snapshot.effectFolders.some(({ id }) => id === folderId);
    if (!folderExists) {
      return null;
    }
  }

  const moved = assignEffectFolder(effect, folderId);

  return replaceCatalogEffect(snapshot, moved);
};

export const samePageSet = (current: readonly string[], next: readonly string[]): boolean => {
  if (current.length !== next.length) {
    return false;
  }

  const ids = new Set(current);

  return next.every((id) => ids.has(id));
};

export type EffectPageChange =
  | {
    kind: 'replace';
    resolvePageIds: (pageOrder: readonly string[]) => string[] | null;
  }
  | {
    kind: 'toggle';
    pageId: string;
    checked: boolean;
  };

type EffectPageChangeResult =
  | {
    status: 'unchanged';
  }
  | {
    status: 'changed';
    data: CatalogData;
  };

export const changeEffectPages = (
  snapshot: CatalogSnapshot,
  { effectId, change }: {
    effectId: string;
    change: EffectPageChange;
  },
): EffectPageChangeResult | null => {
  const effect = snapshot.effects.find(({ id }) => id === effectId);
  if (!effect) {
    return null;
  }

  let pageIds: string[];
  if (change.kind === 'replace') {
    const resolved = change.resolvePageIds(snapshot.pageIds);
    if (!resolved) {
      return null;
    }

    pageIds = resolved;
  } else {
    if (!snapshot.pageIds.includes(change.pageId)) {
      return null;
    }

    const assigned = new Set(effect.pageIds);
    if (change.checked) {
      assigned.add(change.pageId);
    } else {
      assigned.delete(change.pageId);
    }

    pageIds = [...assigned];
  }

  if (samePageSet(effect.pageIds, pageIds)) {
    return { status: 'unchanged' };
  }

  const updated = { ...effect, pageIds };
  const data = replaceCatalogEffect(snapshot, updated);

  return { status: 'changed', data };
};
