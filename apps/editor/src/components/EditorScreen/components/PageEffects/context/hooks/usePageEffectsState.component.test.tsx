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
      folderId: crypto.randomUUID(),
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
  const folderId = stored[0].folderId;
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
  expect(stored[0].folderId).toBe(folderId);
});

test('duplicates the stored visual parameters independently of the editor draft', () => {
  const source = {
    id: crypto.randomUUID(),
    kind: 'visual',
    name: 'Native renderer',
    folderId: crypto.randomUUID(),
    pageIds: ['page-a', 'page-b'],
    options: {
      definitionId: 'custom.frame/@fixture/visual/widget',
      params: {
        kind: { mode: 'native' },
        component: { id: 'renderer-owned' },
        shadow: { id: 'renderer-shadow', style: { zIndex: 21 } },
        image: { id: 'shared', src: 'assets/image.png' },
        nested: [{ id: 'renderer-owned', values: [1, null] }],
      },
      placement: { region: 'storyViewport' },
      depth: { plane: 'aboveNarrative' },
    },
  } satisfies AuthoredEffect;
  const builtin = {
    ...source,
    id: crypto.randomUUID(),
    options: {
      ...source.options,
      definitionId: 'builtin.background',
      depth: { plane: 'background' },
      params: {
        kind: 'image',
        image: { id: 'builtin-item', src: 'assets/image.png' },
      },
    },
  } satisfies AuthoredEffect;
  let stored: AuthoredEffect[] = [source, builtin];

  const { result } = renderHook(() => usePageEffectsState({
    pageId: 'page-a',
    ownerPageId: 'page-a',
    bookEffects: {
      effects: stored,
      read: () => stored,
      write: (next) => {
        stored = next;

        return true;
      },
    },
  }));

  const [customDraft] = result.current.allEffects;
  expect(customDraft).toMatchObject({ kind: 'component' });

  act(() => result.current.duplicateEffect(source.id));
  act(() => result.current.duplicateEffect(builtin.id));
  expect(stored.slice(0, 2)).toEqual([source, builtin]);

  const [
    , , customCopy,
    builtinCopy,
  ] = stored;
  expect(customCopy.id).not.toBe(source.id);
  expect(customCopy).toMatchObject({
    name: 'Native renderer (копия)',
    folderId: source.folderId,
    pageIds: source.pageIds,
    options: source.options,
  });
  expect(customCopy.pageIds).not.toBe(source.pageIds);

  if (customCopy.kind !== 'visual') {
    throw new Error('Expected the custom visual copy');
  }

  expect(customCopy.options.params).toEqual(source.options.params);
  expect(customCopy.options.params.nested).not.toBe(source.options.params.nested);

  expect(builtinCopy.id).not.toBe(builtin.id);
  expect(builtinCopy).toMatchObject({
    options: { params: { image: { src: 'assets/image.png' } } },
  });
  expect(builtinCopy).not.toMatchObject({
    options: { params: { image: { id: 'builtin-item' } } },
  });
});
