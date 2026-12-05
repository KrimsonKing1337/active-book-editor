import { expect, test } from 'vitest';

import type { CatalogSnapshot } from '../effectCatalog';
import { changeEffectPages, moveEffectToFolder } from '../effectCatalog';

const makeSnapshot = (): CatalogSnapshot => ({
  revision: 3,
  pageIds: [
    'a',
    'b',
    'c',
  ],
  effectFolders: [
    { id: 'source', name: 'Source' },
    { id: 'destination', name: 'Destination' },
  ],
  effects: [
    {
      id: 'theme',
      kind: 'audio',
      name: 'Theme',
      pageIds: ['a', 'c'],
      folderId: 'source',
      options: { src: 'assets/theme.wav', type: 'music' },
    },
    {
      id: 'other',
      kind: 'audio',
      name: 'Other',
      pageIds: ['b'],
      options: { src: 'assets/other.wav' },
    },
  ],
});

test('moving an effect changes only its folder and leaves the snapshot intact', () => {
  const snapshot = makeSnapshot();
  const before = structuredClone(snapshot);
  const moved = moveEffectToFolder(snapshot, { effectId: 'theme', folderId: 'destination' });

  expect(moved?.effects[0]).toEqual({ ...snapshot.effects[0], folderId: 'destination' });
  expect(moved?.effects[1]).toBe(snapshot.effects[1]);
  expect(moved?.effectFolders).toBe(snapshot.effectFolders);

  const root = moveEffectToFolder(snapshot, { effectId: 'theme', folderId: undefined });
  const { folderId: _folder, ...expectedRoot } = before.effects[0];
  expect(root?.effects[0]).toEqual(expectedRoot);
  expect(root?.effects[0]).not.toHaveProperty('folderId');
  expect(snapshot).toEqual(before);
});

test('moving produces no write data when the effect or destination is missing or the folder is unchanged', () => {
  const snapshot = makeSnapshot();

  expect(moveEffectToFolder(snapshot, { effectId: 'missing', folderId: 'destination' })).toBeNull();
  expect(moveEffectToFolder(snapshot, { effectId: 'theme', folderId: 'missing' })).toBeNull();
  expect(moveEffectToFolder(snapshot, { effectId: 'theme', folderId: 'source' })).toBeNull();
});

test('replacing assignments resolves against the snapshot order and preserves other fields', () => {
  const snapshot = makeSnapshot();
  const before = structuredClone(snapshot);
  const result = changeEffectPages(snapshot, {
    effectId: 'theme',
    change: { kind: 'replace', resolvePageIds: (order) => order.slice(1) },
  });

  expect(result).toEqual({
    status: 'changed',
    data: {
      effects: [{ ...before.effects[0], pageIds: ['b', 'c'] }, before.effects[1]],
      effectFolders: before.effectFolders,
    },
  });
  expect(snapshot).toEqual(before);
});

test('replacement distinguishes clearing all pages, repeating a set, and rejecting a stale draft', () => {
  const snapshot = makeSnapshot();
  const cleared = changeEffectPages(snapshot, {
    effectId: 'theme',
    change: { kind: 'replace', resolvePageIds: () => [] },
  });
  const unchanged = changeEffectPages(snapshot, {
    effectId: 'theme',
    change: { kind: 'replace', resolvePageIds: () => ['c', 'a'] },
  });
  const stale = changeEffectPages(snapshot, {
    effectId: 'theme',
    change: { kind: 'replace', resolvePageIds: () => null },
  });

  expect(cleared).toMatchObject({
    status: 'changed',
    data: { effects: [{ ...snapshot.effects[0], pageIds: [] }, snapshot.effects[1]] },
  });
  expect(unchanged).toEqual({ status: 'unchanged' });
  expect(stale).toBeNull();
});

test('checkbox changes use the latest assignments and ignore vanished pages or effects', () => {
  const snapshot = makeSnapshot();
  const checked = {
    kind: 'toggle',
    pageId: 'b',
    checked: true,
  } as const;
  const unchecked = {
    kind: 'toggle',
    pageId: 'a',
    checked: false,
  } as const;
  const removedPage = { ...unchecked, pageId: 'missing' };
  const appendedPageIds = [
    'a',
    'c',
    'b',
  ];

  expect(changeEffectPages(snapshot, { effectId: 'theme', change: checked })).toMatchObject({
    status: 'changed',
    data: { effects: [{ ...snapshot.effects[0], pageIds: appendedPageIds }, snapshot.effects[1]] },
  });
  expect(changeEffectPages(snapshot, { effectId: 'theme', change: unchecked })).toMatchObject({
    status: 'changed',
    data: { effects: [{ ...snapshot.effects[0], pageIds: ['c'] }, snapshot.effects[1]] },
  });
  expect(changeEffectPages(snapshot, { effectId: 'theme', change: removedPage })).toBeNull();
  expect(changeEffectPages(snapshot, { effectId: 'missing', change: checked })).toBeNull();
});
