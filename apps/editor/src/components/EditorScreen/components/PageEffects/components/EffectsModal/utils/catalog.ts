import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import { getVisualCategory, visualNeedsAsset } from '@active-book/book-builder/visualEffects';

import type {
  CatalogInput,
  CatalogView,
  EffectCategory,
  EffectCategoryDefinition,
  SortDirection,
} from '../@types';

import { EFFECT_CATEGORIES } from '../constants';

export const getCategoryDefinition = (category: EffectCategory): EffectCategoryDefinition => {
  const definition = EFFECT_CATEGORIES.find((entry) => entry.value === category);

  if (!definition) {
    throw new Error(`Неизвестная категория эффектов: ${category}`);
  }

  return definition;
};

export const effectCategory = (effect: AuthoredEffect): EffectCategory => {
  if (effect.kind === 'visual') {
    return getVisualCategory(effect.options.definitionId);
  }

  return effect.kind;
};

const names = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });

export const compareByName = (
  direction: SortDirection,
  pair: readonly [{
    id: string;
    name: string
  }, {
    id: string;
    name: string
  }],
) => {
  const [left, right] = pair;
  const byName = names.compare(left.name, right.name);

  if (byName && direction === 'descending') {
    return -byName;
  }

  return byName || left.id.localeCompare(right.id, 'en');
};

export const getCatalog = ({
  folders,
  effects,
  pageId,
  filters,
}: CatalogInput) => {
  const {
    query,
    type,
    onlyCurrentPage,
    direction,
  } = filters;
  const search = query.trim().toLocaleLowerCase('ru');
  const matches = (name: string) => name.toLocaleLowerCase('ru').includes(search);
  const isFiltering = Boolean(search || type || onlyCurrentPage);
  const byFolder = new Map<string, AuthoredEffect[]>();
  const root: AuthoredEffect[] = [];
  const matchingFolders = new Set(folders.filter(({ name }) => search && matches(name)).map(({ id }) => id));

  for (const effect of effects) {
    if (onlyCurrentPage && !effect.pageIds.includes(pageId)) {
      continue;
    }

    if (type && effectCategory(effect) !== type) {
      continue;
    }

    const folderMatches = effect.folderId && matchingFolders.has(effect.folderId);

    if (search && !matches(effect.name) && !folderMatches) {
      continue;
    }

    if (effect.folderId) {
      const items = byFolder.get(effect.folderId) ?? [];

      items.push(effect);
      byFolder.set(effect.folderId, items);
    } else {
      root.push(effect);
    }
  }

  const compare = (left: AuthoredEffect | EffectFolder, right: AuthoredEffect | EffectFolder) => {
    return compareByName(direction, [left, right]);
  };
  const visibleFolders = folders.filter(({ id }) => {
    return !isFiltering || matchingFolders.has(id) || byFolder.has(id);
  });
  const visible = visibleFolders.sort(compare).map((folder) => {
    return { folderCur: folder, effects: (byFolder.get(folder.id) ?? []).sort(compare) };
  });

  return { root: root.sort(compare), folders: visible };
};

export const missingEffectAsset = (effect: AuthoredEffect): boolean => {
  if (effect.kind === 'audio') {
    return !effect.options.src;
  }

  if (effect.kind === 'visual') {
    return visualNeedsAsset(effect.options);
  }

  return false;
};

export const folderLabel = (folder: EffectFolder, folders: EffectFolder[]) => {
  const duplicates = folders.some(({ id, name }) => id !== folder.id && name === folder.name);

  if (duplicates) {
    return `${folder.name} · ${folder.id}`;
  }

  return folder.name;
};

export const viewTitle = (view: CatalogView) => {
  switch (view.kind) {
    case 'createEffect':
      return getCategoryDefinition(view.category).label;
    case 'folderScope':
      return 'Назначить страницы папке';
    case 'folderRemoval':
      return 'Удалить папку';
    case 'folderName':
      if (view.folderId) {
        return 'Переименовать папку';
      }

      return 'Создать папку';
  }
};
