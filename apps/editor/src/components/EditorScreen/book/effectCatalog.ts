import type { AuthoredEffect } from '@active-book/types';

import type { BookDocument } from '@active-book/book-builder/book';

export type CatalogData = Pick<BookDocument, 'effectFolders' | 'effects'>;

export type CatalogSnapshot = CatalogData & {
  revision: number;
  pageIds: string[];
};

export type CatalogAccess = CatalogData & {
  error?: string;
  read: () => CatalogSnapshot | null;
  write: (next: CatalogData, revision: number) => boolean;
};

export const assignEffectFolder = (
  effect: AuthoredEffect,
  folderId: string | undefined): AuthoredEffect => {
  if (effect.folderId === folderId) {
    return effect;
  }

  if (folderId) {
    return { ...effect, folderId };
  }

  const { folderId: _folder, ...root } = effect;

  return root;
};

const replaceCatalogEffect = (
  snapshot: CatalogSnapshot,
  replacement: AuthoredEffect): CatalogData => {
  const effects = snapshot.effects.map((effect) => {
    if (effect.id === replacement.id) {
      return replacement;
    }

    return effect;
  });

  return { effects, effectFolders: snapshot.effectFolders };
};

type MoveEffectToFolderOptions = {
  effectId: string;
  folderId: string | undefined;
};

export const moveEffectToFolder = (
  snapshot: CatalogSnapshot,
  options: MoveEffectToFolderOptions,
): CatalogData | null => {
  const { effectId, folderId } = options;

  const effect = snapshot.effects.find(({ id }) => {
    return id === effectId;
  });

  if (!effect || effect.folderId === folderId) {
    return null;
  }

  if (folderId) {
    const folderExists = snapshot.effectFolders.some(({ id }) => {
      return id === folderId;
    });

    if (!folderExists) {
      return null;
    }
  }

  const moved = assignEffectFolder(effect, folderId);

  return replaceCatalogEffect(snapshot, moved);
};

export const samePageSet = (
  current: readonly string[],
  next: readonly string[]): boolean => {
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

type ChangeEffectPagesOptions = {
  effectId: string;
  change: EffectPageChange;
};

export const changeEffectPages = (
  snapshot: CatalogSnapshot,
  options: ChangeEffectPagesOptions,
): EffectPageChangeResult | null => {
  const { effectId, change } = options;

  const effect = snapshot.effects.find(({ id }) => {
    return id === effectId;
  });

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

  const isUnchanged = samePageSet(effect.pageIds, pageIds);

  if (isUnchanged) {
    return { status: 'unchanged' };
  }

  const updated = { ...effect, pageIds };
  const data = replaceCatalogEffect(snapshot, updated);

  return { status: 'changed', data };
};
