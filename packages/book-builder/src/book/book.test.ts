import { expect, test } from 'vitest';

import { isBookDocument } from './book';

const page = { id: 'one', document: { type: 'doc', content: [{ type: 'paragraph' }] } };
const book = {
  type: 'book',
  textPresets: [],
  effectFolders: [],
  pages: [page],
  effects: [],
};

test('requires pages, a dense effects list and unique page IDs', () => {
  expect(isBookDocument(book)).toBe(true);
  expect(isBookDocument({ ...book, pages: [] })).toBe(false);
  expect(isBookDocument({ ...book, pages: [page, page] })).toBe(false);
  expect(isBookDocument({ ...book, effects: undefined })).toBe(false);
  expect(isBookDocument({ ...book, pages: Array(1) })).toBe(false);
  expect(isBookDocument({ ...book, effects: Array(1) })).toBe(false);
});

test.each([
  'visualEffects',
  'audioEffects',
  'hardwareEffects',
])('rejects the previous book field %s', (field) => {
  expect(isBookDocument({ ...book, [field]: [] })).toBe(false);
});

test.each([
  'visualEffects',
  'pageEffects',
  'audioEffects',
])('rejects the previous page attribute %s', (field) => {
  const invalid = { ...page, document: { ...page.document, attrs: { [field]: [] } } };
  expect(isBookDocument({ ...book, pages: [invalid] })).toBe(false);
});

test('validates required flat folders and explicit membership', () => {
  const id = 'a175036d-3086-4ab9-8caa-e9969303aa78';
  const folder = { id, name: 'Дождь' };
  const effect = {
    id: '524e87b1-57f4-4a46-9223-360b97ef1d4e',
    name: 'Гром',
    kind: 'vibration',
    pageIds: ['one'],
    options: { duration: 10 },
    folderId: id,
  };

  expect(isBookDocument({
    ...book,
    effectFolders: [folder],
    effects: [effect],
  })).toBe(true);
  expect(isBookDocument({ ...book, effectFolders: undefined })).toBe(false);
  expect(isBookDocument({ ...book, effectFolders: [folder, { ...folder, id: id.toUpperCase() }] })).toBe(false);
  expect(isBookDocument({ ...book, effectFolders: [{ ...folder, name: ' ' }] })).toBe(false);
  expect(isBookDocument({ ...book, effectFolders: [{ ...folder, id: 'invalid' }] })).toBe(false);
  expect(isBookDocument({ ...book, effects: [effect] })).toBe(false);
  expect(isBookDocument({ ...book, effectFolders: [{ ...folder, parentId: id }] })).toBe(false);
});
