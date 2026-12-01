import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import type { CatalogData, CatalogSnapshot } from '@components/EditorScreen/book/effectCatalog';

import { samePageSet } from './scopeRange';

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

export const folderMembers = (data: CatalogData, id: string) => data.effects.filter((effect) => effect.folderId === id);

export const deleteFolder = (data: CatalogData, options: {
  id: string;
  withEffects: boolean
}): CatalogData => {
  const { id, withEffects } = options;
  const effectFolders = data.effectFolders.filter((folder) => folder.id !== id);

  if (effectFolders.length === data.effectFolders.length) {
    return data;
  }

  let effects = data.effects;

  if (withEffects) {
    effects = effects.filter((effect) => effect.folderId !== id);
  } else {
    effects = effects.map((effect) => {
      if (effect.folderId === id) {
        return assignEffectFolder(effect, undefined);
      }

      return effect;
    });
  }

  return { effectFolders, effects };
};

export const upsertFolder = (data: CatalogData, folder: EffectFolder): CatalogData => {
  const previous = data.effectFolders.find(({ id }) => id === folder.id);

  if (!previous) {
    return { ...data, effectFolders: [...data.effectFolders, folder] };
  }

  if (previous.name === folder.name) {
    return data;
  }

  const effectFolders = data.effectFolders.map((item) => {
    if (item.id === folder.id) {
      return folder;
    }

    return item;
  });

  return { ...data, effectFolders };
};

export type ScopeMode = 'append' | 'replace';

type FolderScope = {
  folderId: string;
  pageIds: string[];
  mode: ScopeMode;
};

export const prepareFolderScope = (snapshot: CatalogSnapshot, options: FolderScope) => {
  const {
    folderId,
    pageIds,
    mode,
  } = options;
  const folder = snapshot.effectFolders.find(({ id }) => id === folderId);

  if (!folder) {
    return null;
  }

  const members: string[] = [];
  const changes = new Map<string, {
    before: string[];
    after: string[]
  }>();
  const effects = snapshot.effects.map((effect) => {
    if (effect.folderId !== folderId) {
      return effect;
    }

    members.push(effect.id);
    let next = pageIds;

    if (mode === 'append') {
      next = [...new Set([...effect.pageIds, ...pageIds])];
    }

    if (samePageSet(effect.pageIds, next)) {
      return effect;
    }

    changes.set(effect.id, { before: [...effect.pageIds].sort(), after: [...next].sort() });

    return { ...effect, pageIds: next };
  });
  const orderedChanges = members.sort().map((id) => [id, changes.get(id)]);

  return {
    revision: snapshot.revision,
    data: { effectFolders: snapshot.effectFolders, effects },
    count: members.length,
    changed: changes.size,
    signature: JSON.stringify({
      name: folder.name,
      pageIds,
      mode,
      orderedChanges,
    }),
  };
};
