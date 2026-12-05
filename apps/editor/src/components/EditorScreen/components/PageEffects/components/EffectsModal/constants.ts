import type { CatalogFilters, EffectCategoryDefinition } from './@types';

export const EFFECT_CATEGORIES: EffectCategoryDefinition[] = [
  {
    value: 'audio',
    label: 'Звук',
    groups: [
      {
        choice: { category: 'audio', kind: 'sfx' },
        addLabel: 'Добавить звуковой эффект',
      },
      {
        choice: { category: 'audio', kind: 'music' },
        addLabel: 'Добавить музыку',
      },
      {
        choice: { category: 'audio', kind: 'bg' },
        addLabel: 'Добавить фоновый звук',
      },
    ],
  },
  {
    value: 'background',
    label: 'Фон',
    groups: [
      {
        choice: { category: 'background', kind: 'background' },
        addLabel: 'Добавить фон',
      },
      {
        choice: { category: 'background', kind: 'image' },
        addLabel: 'Добавить изображение',
      },
      {
        choice: { category: 'background', kind: 'video' },
        addLabel: 'Добавить видео',
      },
      {
        choice: { category: 'background', kind: 'shadow' },
        addLabel: 'Добавить затемнение',
      },
      {
        choice: { category: 'background', kind: 'component' },
        addLabel: 'Добавить фоновый компонент',
      },
    ],
  },
  {
    value: 'frame',
    label: 'Рамка',
    groups: [
      {
        choice: { category: 'frame', kind: 'shadow' },
        addLabel: 'Добавить рамочную тень',
      },
      {
        choice: { category: 'frame', kind: 'text' },
        addLabel: 'Добавить рамочный текст',
      },
      {
        choice: { category: 'frame', kind: 'component' },
        addLabel: 'Добавить рамочный компонент',
      },
    ],
  },
  {
    value: 'vibration',
    label: 'Вибрация',
    groups: [
      {
        choice: { category: 'vibration', kind: 'vibration' },
        addLabel: 'Добавить вибрацию',
      },
    ],
  },
  {
    value: 'flashlight',
    label: 'Вспышка',
    groups: [
      {
        choice: { category: 'flashlight', kind: 'flashlight' },
        addLabel: 'Добавить вспышку',
      },
    ],
  },
];

export const defaultCatalogFilters: CatalogFilters = {
  query: '',
  type: '',
  onlyCurrentPage: true,
  direction: 'ascending',
};
