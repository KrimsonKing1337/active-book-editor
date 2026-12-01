import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import { getVisualCategory, visualNeedsAsset } from '@active-book/book-builder/visualEffects';

import type { EditorEffectDraft } from '../../@types';

export type EffectCategory = EditorEffectDraft['type'];

export type EffectGroup = {
  value: string;
  label: string;
  addLabel: string;
};

export type EffectCategoryDefinition = {
  value: EffectCategory;
  label: string;
  description: string;
  groups: EffectGroup[];
};

export const EFFECT_CATEGORIES: EffectCategoryDefinition[] = [
  {
    value: 'audio',
    label: 'Audio',
    description: 'Звуковые эффекты и музыка',
    groups: [
      {
        value: 'sfx',
        label: 'SFX',
        addLabel: 'Добавить SFX',
      },
      {
        value: 'music',
        label: 'Music',
        addLabel: 'Добавить музыку',
      },
      {
        value: 'bg',
        label: 'Background',
        addLabel: 'Добавить фоновый звук',
      },
    ],
  },
  {
    value: 'background',
    label: 'Background',
    description: 'Фон, изображения, видео и затемнение',
    groups: [
      {
        value: 'background',
        label: 'Background',
        addLabel: 'Добавить фон',
      },
      {
        value: 'image',
        label: 'Image',
        addLabel: 'Добавить изображение',
      },
      {
        value: 'video',
        label: 'Video',
        addLabel: 'Добавить видео',
      },
      {
        value: 'shadow',
        label: 'Shadow',
        addLabel: 'Добавить затемнение',
      },
      {
        value: 'component',
        label: 'Component',
        addLabel: 'Добавить фоновый компонент',
      },
    ],
  },
  {
    value: 'frame',
    label: 'Frame',
    description: 'Рамочные тени, текст и компоненты',
    groups: [
      {
        value: 'shadow',
        label: 'Shadow',
        addLabel: 'Добавить рамочную тень',
      },
      {
        value: 'text',
        label: 'Text',
        addLabel: 'Добавить рамочный текст',
      },
      {
        value: 'component',
        label: 'Component',
        addLabel: 'Добавить рамочный компонент',
      },
    ],
  },
  {
    value: 'vibration',
    label: 'Vibration',
    description: 'Вибрация устройства',
    groups: [
      {
        value: 'vibration',
        label: 'Vibration',
        addLabel: 'Добавить вибрацию',
      },
    ],
  },
  {
    value: 'flashlight',
    label: 'Flashlight',
    description: 'Вспышки и фонарик',
    groups: [
      {
        value: 'flashlight',
        label: 'Flashlight',
        addLabel: 'Добавить вспышку',
      },
    ],
  },
];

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

export type SortDirection = 'ascending' | 'descending';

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

export type CatalogFilters = {
  query: string;
  type: EffectCategory | '';
  onlyCurrentPage: boolean;
  direction: SortDirection;
};

export const defaultCatalogFilters: CatalogFilters = {
  query: '',
  type: '',
  onlyCurrentPage: true,
  direction: 'ascending',
};

type CatalogInput = {
  folders: readonly EffectFolder[];
  effects: readonly AuthoredEffect[];
  pageId: string;
  filters: CatalogFilters;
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
