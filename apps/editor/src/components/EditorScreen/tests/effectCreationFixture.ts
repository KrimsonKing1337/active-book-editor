import {
  createAudioEffect,
  createBackgroundEffect,
  createFlashlightEffect,
  createFrameEffect,
  createVibrationEffect,
} from '../components/PageEffects/utils';

export const createVariants = () => [
  {
    category: 'Звук',
    label: 'Добавить звуковой эффект',
    draft: createAudioEffect('sfx'),
  },
  {
    category: 'Звук',
    label: 'Добавить музыку',
    draft: createAudioEffect('music'),
  },
  {
    category: 'Звук',
    label: 'Добавить фоновый звук',
    draft: createAudioEffect('bg'),
  },
  {
    category: 'Фон',
    label: 'Добавить фон',
    draft: createBackgroundEffect('background'),
  },
  {
    category: 'Фон',
    label: 'Добавить изображение',
    draft: createBackgroundEffect('image'),
  },
  {
    category: 'Фон',
    label: 'Добавить видео',
    draft: createBackgroundEffect('video'),
  },
  {
    category: 'Фон',
    label: 'Добавить затемнение',
    draft: createBackgroundEffect('shadow'),
  },
  {
    category: 'Фон',
    label: 'Добавить фоновый компонент',
    draft: createBackgroundEffect('component'),
  },
  {
    category: 'Рамка',
    label: 'Добавить рамочную тень',
    draft: createFrameEffect('shadow'),
  },
  {
    category: 'Рамка',
    label: 'Добавить рамочный текст',
    draft: createFrameEffect('text'),
  },
  {
    category: 'Рамка',
    label: 'Добавить рамочный компонент',
    draft: createFrameEffect('component'),
  },
  {
    category: 'Вибрация',
    label: 'Добавить вибрацию',
    draft: createVibrationEffect(),
  },
  {
    category: 'Вспышка',
    label: 'Добавить вспышку',
    draft: createFlashlightEffect(),
  },
];
