import { expect, test } from 'vitest';

import { isBookDocument } from './book';

const page = { id: 'one', document: { type: 'doc', content: [{ type: 'paragraph' }] } };
const book = {
  type: 'book',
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
