import type { EffectFolder } from '@active-book/types';

import type { CatalogData, CatalogSnapshot } from '@components/EditorScreen/book/effectCatalog';

import { assignEffectFolder, samePageSet } from '@components/EditorScreen/book/effectCatalog';

import type { FolderScope } from '../@types';

export const folderMembers = (data: CatalogData, id: string) => {
  return data.effects.filter((cur) => cur.folderId === id);
};

type DeleteFolderOptions = {
  id: string;
  withEffects: boolean;
};

export const deleteFolder = (
  data: CatalogData,
  options: DeleteFolderOptions,
): CatalogData => {
  const { id, withEffects } = options;

  const effectFolders = data.effectFolders.filter((folderCur) => {
    return folderCur.id !== id;
  });

  if (effectFolders.length === data.effectFolders.length) {
    return data;
  }

  let effects = data.effects;

  if (withEffects) {
    effects = effects.filter((effect) => effect.folderId !== id);
  } else {
    effects = effects.map((effectCur) => {
      if (effectCur.folderId === id) {
        return assignEffectFolder(effectCur, undefined);
      }

      return effectCur;
    });
  }

  return { effectFolders, effects };
};

export const upsertFolder = (
  data: CatalogData,
  folder: EffectFolder,
): CatalogData => {
  const previous = data.effectFolders.find(({ id }) => {
    return id === folder.id;
  });

  if (!previous) {
    const effectFolders = [...data.effectFolders, folder];

    return {
      ...data,
      effectFolders,
    };
  }

  if (previous.name === folder.name) {
    return data;
  }

  const effectFolders = data.effectFolders.map((folderCur) => {
    if (folderCur.id === folder.id) {
      return folder;
    }

    return folderCur;
  });

  return {
    ...data,
    effectFolders,
  };
};

type PrepareFolderScopeChange = {
  before: string[];
  after: string[];
};

export const prepareFolderScope = (snapshot: CatalogSnapshot, options: FolderScope) => {
  const {
    folderId,
    pageIds,
    mode,
  } = options;

  const folder = snapshot.effectFolders.find(({ id }) => {
    return id === folderId;
  });

  if (!folder) {
    return null;
  }

  const members: string[] = [];
  const changes = new Map<string, PrepareFolderScopeChange>();

  const effects = snapshot.effects.map((effectCur) => {
    if (effectCur.folderId !== folderId) {
      return effectCur;
    }

    members.push(effectCur.id);

    let next = pageIds;

    if (mode === 'append') {
      const newValue = [...effectCur.pageIds, ...pageIds];

      next = [...new Set(newValue)];
    }

    if (samePageSet(effectCur.pageIds, next)) {
      return effectCur;
    }

    const before = [...effectCur.pageIds].sort();
    const after = [...next].sort();

    changes.set(effectCur.id, { before, after });

    return { ...effectCur, pageIds: next };
  });

  members.sort();

  const orderedChanges = members.map((id) => {
    const change = changes.get(id);

    return [id, change];
  });

  const data = {
    effects,
    effectFolders: snapshot.effectFolders,
  };

  const signature = {
    name: folder.name,
    pageIds,
    mode,
    orderedChanges,
  };

  return {
    revision: snapshot.revision,
    data,
    count: members.length,
    changed: changes.size,
    signature: JSON.stringify(signature),
  };
};
