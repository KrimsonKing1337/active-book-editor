import type { BookTextPreset } from '@active-book/types';

import { builtinTextPresetIds } from '@active-book/book-builder/content';

export const builtinPresets: readonly BookTextPreset[] = [
  {
    id: builtinTextPresetIds.action,
    name: 'Триггер',
    style: {
      color: '#FD0006',
      weight: 700,
      opacity: 0.85,
    },
  },
  {
    id: builtinTextPresetIds.link,
    name: 'Ссылка',
    style: { color: '#6DB8FF', underline: true },
  },
  {
    id: builtinTextPresetIds.comment,
    name: 'Комментарий автора',
    style: {
      color: '#FFDD00',
      weight: 700,
      opacity: 0.85,
    },
  },
  {
    id: builtinTextPresetIds.easterEgg,
    name: 'Пасхалка',
    style: { opacity: 0.85, motion: 'nudge' },
  },
];
