import type { CatalogFilters, EffectCategoryDefinition } from './@types';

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

export const defaultCatalogFilters: CatalogFilters = {
  query: '',
  type: '',
  onlyCurrentPage: true,
  direction: 'ascending',
};
