import { expect, test } from 'vitest';

import type { AuthoredEffect } from '@active-book/types';

import { defaultCatalogFilters } from '../../constants';

import { getCatalog } from '../catalog';
import {
  deleteFolder,
  prepareFolderScope,
  upsertFolder,
} from '../catalogOperations';

const folders = [
  { id: 'later', name: 'Эхо 10' },
  { id: 'empty', name: 'Эхо 2' },
  { id: 'earlier', name: 'Эхо 10' },
];

const fixture: AuthoredEffect[] = [
  {
    id: 'flash',
    kind: 'flashlight',
    pageIds: ['p1'],
    name: 'Туман',
    options: { duration: 80 },
    folderId: 'earlier',
  },
  {
    id: 'voice',
    kind: 'audio',
    pageIds: [],
    name: 'Шорох',
    options: {},
    folderId: 'earlier',
  },
  {
    id: 'vibration',
    kind: 'vibration',
    pageIds: ['p2'],
    name: 'Туман',
    options: { duration: 90 },
    folderId: 'later',
  },
  {
    id: 'tone',
    kind: 'audio',
    pageIds: ['p1'],
    name: 'Фон',
    options: {},
  },
];

test('clearing the page filter reveals empty folders and unassigned effects', () => {
  const view = (pageId: string, onlyCurrentPage: boolean) => getCatalog({
    folders,
    effects: fixture,
    pageId,
    filters: { ...defaultCatalogFilters, onlyCurrentPage },
  });
  const first = view('p1', true);
  expect(first.root.map(({ id }) => id)).toEqual(['tone']);
  expect(first.folders.map(({ folderCur }) => folderCur.id)).toEqual(['earlier']);
  expect(view('p2', true).folders.map(({ folderCur }) => folderCur.id)).toEqual(['later']);

  const all = view('p1', false);
  expect(all.folders.map(({ folderCur }) => folderCur.id)).toEqual([
    'empty',
    'earlier',
    'later',
  ]);
  expect(all.folders[1].effects.map(({ id }) => id)).toEqual(['flash', 'voice']);
  expect(view('p2', false)).toEqual(all);
  expect(folders.map(({ id }) => id)).toEqual([
    'later',
    'empty',
    'earlier',
  ]);
});

test('folder name search shows eligible children and applies kind and page filters to those children', () => {
  const filtered = getCatalog({
    folders,
    effects: fixture,
    pageId: 'p1',
    filters: {
      query: ' ЭХО ',
      type: 'audio',
      onlyCurrentPage: false,
      direction: 'descending',
    },
  });

  expect(filtered.root).toEqual([]);
  expect(filtered.folders.map(({ folderCur, effects }) => [folderCur.id, effects.map(({ id }) => id)])).toEqual([
    ['earlier', ['voice']],
    ['later', []],
    ['empty', []],
  ]);
});

test('folder mutations preserve the members or delete them according to the requested mode', () => {
  const data = { effectFolders: folders, effects: fixture };
  const renamed = upsertFolder(data, { id: 'earlier', name: 'Ветер' });
  expect(renamed.effectFolders[2]).toEqual({ id: 'earlier', name: 'Ветер' });
  expect(renamed.effects).toBe(fixture);
  const moved = deleteFolder(renamed, { id: 'earlier', withEffects: false });
  expect(moved.effects.map(({ folderId }) => folderId)).toEqual([
    undefined,
    undefined,
    'later',
    undefined,
  ]);
  expect(moved.effects[0]).toEqual({
    id: 'flash',
    kind: 'flashlight',
    pageIds: ['p1'],
    name: 'Туман',
    options: { duration: 80 },
  });
  const removed = deleteFolder(renamed, { id: 'earlier', withEffects: true });
  expect(removed.effects.map(({ id }) => id)).toEqual(['vibration', 'tone']);
  expect(deleteFolder(data, { id: 'empty', withEffects: true }).effects).toEqual(fixture);
});

test('bulk add and replace operate on sets of page IDs across every member including unassigned effects', () => {
  const snapshot = {
    effectFolders: folders,
    effects: fixture,
    pageIds: ['p1', 'p2'],
    revision: 3,
  };
  const folderId = 'earlier';
  const append = prepareFolderScope(snapshot, {
    folderId,
    mode: 'append',
    pageIds: ['p1', 'p2'],
  });

  expect(append?.data.effects.map(({ pageIds }) => pageIds)).toEqual([
    ['p1', 'p2'],
    ['p1', 'p2'],
    ['p2'],
    ['p1'],
  ]);
  expect(append?.changed).toBe(2);

  const repeated = prepareFolderScope(
    { ...snapshot, effects: append?.data.effects ?? [] },
    {
      folderId,
      mode: 'replace',
      pageIds: ['p2', 'p1'],
    },
  );
  expect(repeated?.changed).toBe(0);
  expect(prepareFolderScope(snapshot, {
    folderId,
    mode: 'append',
    pageIds: [],
  })?.changed).toBe(0);
  const cleared = prepareFolderScope(snapshot, {
    folderId,
    mode: 'replace',
    pageIds: [],
  });
  expect(cleared?.changed).toBe(1);
  expect(cleared?.data.effects.map(({ pageIds }) => pageIds)).toEqual([
    [],
    [],
    ['p2'],
    ['p1'],
  ]);
  expect(cleared?.data.effects[0]).toMatchObject({ ...fixture[0], pageIds: [] });
});
