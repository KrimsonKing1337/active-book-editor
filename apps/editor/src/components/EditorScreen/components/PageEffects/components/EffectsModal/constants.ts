import type { CatalogFilters, EffectCategoryDefinition } from './@types';

export const EFFECT_CATEGORIES: EffectCategoryDefinition[] = [
  {
    value: 'audio',
    label: 'Звук',
    description: 'Звуковые эффекты и музыка',
    groups: [
      {
        value: 'sfx',
        label: 'Звуковой эффект',
        addLabel: 'Добавить звуковой эффект',
      },
      {
        value: 'music',
        label: 'Музыка',
        addLabel: 'Добавить музыку',
      },
      {
        value: 'bg',
        label: 'Фоновый звук',
        addLabel: 'Добавить фоновый звук',
      },
    ],
  },
  {
    value: 'background',
    label: 'Фон',
    description: 'Фон, изображения, видео и затемнение',
    groups: [
      {
        value: 'background',
        label: 'Фон',
        addLabel: 'Добавить фон',
      },
      {
        value: 'image',
        label: 'Изображение',
        addLabel: 'Добавить изображение',
      },
      {
        value: 'video',
        label: 'Видео',
        addLabel: 'Добавить видео',
      },
      {
        value: 'shadow',
        label: 'Тень',
        addLabel: 'Добавить затемнение',
      },
      {
        value: 'component',
        label: 'Компонент',
        addLabel: 'Добавить фоновый компонент',
      },
    ],
  },
  {
    value: 'frame',
    label: 'Рамка',
    description: 'Рамочные тени, текст и компоненты',
    groups: [
      {
        value: 'shadow',
        label: 'Тень',
        addLabel: 'Добавить рамочную тень',
      },
      {
        value: 'text',
        label: 'Текст',
        addLabel: 'Добавить рамочный текст',
      },
      {
        value: 'component',
        label: 'Компонент',
        addLabel: 'Добавить рамочный компонент',
      },
    ],
  },
  {
    value: 'vibration',
    label: 'Вибрация',
    description: 'Вибрация устройства',
    groups: [
      {
        value: 'vibration',
        label: 'Вибрация',
        addLabel: 'Добавить вибрацию',
      },
    ],
  },
  {
    value: 'flashlight',
    label: 'Вспышка',
    description: 'Вспышки и фонарик',
    groups: [
      {
        value: 'flashlight',
        label: 'Вспышка',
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
