import { expect, test } from 'vitest';

import type { BookTextStyleAttributes } from '@active-book/types';

import { readBookDocument } from '../../book';
import { compileBookDocument } from '../../bookPreparation';

import { getInlineTextStyle, resolveTextStyle } from '../textStyle';
import { assertTextPresetStyles } from '../textPresets';

const presetId = 'builtin.action';
const preset = {
  id: presetId,
  name: 'Trigger saved in this book',
  style: {
    color: '#137850',
    weight: 700,
    underline: true,
  },
};

const paragraph = {
  type: 'paragraph',
  content: [
    {
      type: 'text',
      text: 'Linked',
      marks: [
        { type: 'link', attrs: { href: 'https://example.com' } },
        { type: 'textStyle', attrs: { presetId, overrides: { color: null, weight: 400 } } },
      ],
    },
  ],
};

const list = {
  type: 'bulletList',
  content: [{ type: 'listItem', content: [paragraph] }],
};

const book = {
  type: 'book',
  effects: [],
  effectFolders: [],
  textPresets: [
    preset,
    {
      id: 'builtin.comment',
      name: 'Unused',
      style: {},
    },
  ],
  pages: [
    { id: 'first', document: { type: 'doc', content: [paragraph] } },
    {
      id: 'second',
      document: {
        type: 'doc',
        content: [{ type: 'carousel', content: [{ type: 'carouselSlide', content: [list] }] }],
      },
    },
  ],
};

test('preserves definitions on open and emits one style per used preset across pages', () => {
  expect(readBookDocument(book)).toEqual(book);

  const built = compileBookDocument(book);

  expect(built.textStyles).toEqual({ [presetId]: preset.style });
  expect(built.pages).toEqual(book.pages);
  assertTextPresetStyles(built.textStyles);
  expect(() => assertTextPresetStyles({ [presetId]: { color: 'var(--accent)' } })).toThrow(
    'textStyles.builtin.action.color',
  );
});

test('validates references inside a carousel slide list with the exact reference path', () => {
  const [first, second] = book.pages;

  expect(() => compileBookDocument({
    ...book,
    pages: [second, first],
    textPresets: [],
  })).toThrow(
    'pages[0].document.content[0].content[0].content[0].content[0].content[0].content[0].marks[1].attrs.presetId',
  );
});

test.each([
  [undefined, 'textPresets'],
  [[preset, { ...preset }], 'textPresets[1].id'],
  [[{ ...preset, id: 'builtin.unknown' }], 'textPresets[0].id'],
  [[{ ...preset, name: ' ' }], 'textPresets[0].name'],
  [[{ ...preset, parentId: 'builtin.comment' }], 'textPresets[0].parentId'],
  [[{ ...preset, style: { color: null } }], 'textPresets[0].style.color'],
  [[{ ...preset, style: { opacity: Infinity } }], 'textPresets[0].style.opacity'],
  [[{ ...preset, style: { fontWeight: 700 } }], 'textPresets[0].style.fontWeight'],
])('rejects invalid preset definitions (%j)', (textPresets, path) => {
  expect(() => readBookDocument({ ...book, textPresets })).toThrow(path);
});

test('resolves inherited, cancelled, and explicit properties in order', () => {
  const styles = compileBookDocument(book).textStyles;
  const attrs: BookTextStyleAttributes = {
    presetId,
    overrides: {
      color: null,
      weight: 400,
      underline: false,
    },
  };
  const resolved = resolveTextStyle(attrs, styles);

  expect(resolveTextStyle({ presetId, overrides: {} }, styles)).toEqual(preset.style);
  expect(resolved).toEqual({ weight: 400, underline: false });
  expect(getInlineTextStyle(resolved).fontWeight).toBe(400);

  const explicit = getInlineTextStyle(resolved, new Set(['bold', 'underline']));

  expect(explicit.fontWeight).toBe(700);
  expect(explicit.textDecorationLine).toBe('underline');
});
