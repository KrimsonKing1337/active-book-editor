import type { BookTextPreset } from '@active-book/types';

export const builtinPresets: readonly BookTextPreset[] = [
  {
    id: 'builtin.action',
    name: 'Триггер',
    style: {
      color: '#FD0006',
      weight: 700,
      opacity: 0.85,
    },
  },
  {
    id: 'builtin.link',
    name: 'Ссылка',
    style: { color: '#6DB8FF', underline: true },
  },
  {
    id: 'builtin.comment',
    name: 'Комментарий автора',
    style: {
      color: '#FFDD00',
      weight: 700,
      opacity: 0.85,
    },
  },
  {
    id: 'builtin.hint',
    name: 'Пасхалка',
    style: { opacity: 0.85, motion: 'nudge' },
  },
];
