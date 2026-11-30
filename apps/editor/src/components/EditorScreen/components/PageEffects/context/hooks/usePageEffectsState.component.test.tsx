import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import type { AuthoredEffect } from '@active-book/types';

import type { BookEffectsAccess } from '../../../../book/useBookPages';

import { usePageEffectsState } from './usePageEffectsState';

test('the same book effect is editable on either assigned page and stale writes are discarded', () => {
  const id = crypto.randomUUID();
  let stored: AuthoredEffect[] = [
    {
      id,
      kind: 'vibration',
      name: 'Shared',
      pageIds: ['old-page', 'current-page'],
      options: { duration: 50 },
    },
  ];
  const access = (): BookEffectsAccess => ({
    effects: stored,
    read: () => stored,
    write: (next) => {
      stored = next;

      return true;
    },
  });
  const { result, rerender } = renderHook(({ pageId }) => usePageEffectsState({
    pageId,
    ownerPageId: pageId,
    bookEffects: access(),
  }), { initialProps: { pageId: 'old-page' } });

  expect(result.current.effects[0].id).toBe(id);
  const staleWrite = result.current.writeEffects;
  rerender({ pageId: 'current-page' });
  expect(result.current.effects[0].id).toBe(id);
  act(() => staleWrite([]));
  expect(stored).toHaveLength(1);

  const [draft] = result.current.getCurrentEffects();
  act(() => result.current.writeEffects([{ ...draft, name: 'Edited' }]));
  rerender({ pageId: 'old-page' });
  expect(result.current.effects[0]).toMatchObject({ id, name: 'Edited' });
  expect(stored[0].pageIds).toEqual(['old-page', 'current-page']);
});
