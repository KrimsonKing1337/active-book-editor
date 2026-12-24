import { expect, test } from 'vitest';

import type { BookTextStyleAttributes } from '@active-book/types';

import { readBookDocument } from '../../book';
import { compileBookDocument } from '../../bookPreparation';

import { getInlineTextStyle, resolveTextStyle } from '../textStyle';
import { assertTextPresetStyles, builtinTextPresetIds } from '../textPresets';

const presetId = builtinTextPresetIds.action;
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
      id: builtinTextPresetIds.comment,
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
    'textStyles.ab.preset.action.color',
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
  [[{ ...preset, id: 'ab.preset.unknown' }], 'textPresets[0].id'],
  [[{ ...preset, id: 'ab.internal.mixed' }], 'textPresets[0].id'],
  [[{ ...preset, id: '' }], 'textPresets[0].id'],
  [[{ ...preset, id: ' ' }], 'textPresets[0].id'],
  [[{ ...preset, id: '\tpreset' }], 'textPresets[0].id'],
  [[{ ...preset, id: 'preset\u00A0' }], 'textPresets[0].id'],
  [[{ ...preset, id: 12 }], 'textPresets[0].id'],
  [[{ ...preset, name: ' ' }], 'textPresets[0].name'],
  [[{ ...preset, parentId: builtinTextPresetIds.comment }], 'textPresets[0].parentId'],
  [[{ ...preset, style: { color: null } }], 'textPresets[0].style.color'],
  [[{ ...preset, style: { opacity: Infinity } }], 'textPresets[0].style.opacity'],
  [[{ ...preset, style: { fontWeight: 700 } }], 'textPresets[0].style.fontWeight'],
])('rejects invalid preset definitions (%j)', (textPresets, path) => {
  expect(() => readBookDocument({ ...book, textPresets })).toThrow(path);
});

test('preserves arbitrary case-sensitive IDs as own keys after serialization', () => {
  const textPresets = [
    {
      id: 'mixed',
      name: 'Lowercase',
      style: { color: '#12467A' },
    },
    {
      id: 'Mixed',
      name: 'Uppercase',
      style: { color: '#AB2323' },
    },
    {
      id: '__proto__',
      name: 'Own key',
      style: { color: '#117733' },
    },
    {
      id: 'constructor',
      name: 'Constructor key',
      style: { color: '#335577' },
    },
  ];

  const content = textPresets.map(({ id, name }) => ({
    type: 'text',
    text: name,
    marks: [{ type: 'textStyle', attrs: { presetId: id, overrides: {} } }],
  }));
  const document = { type: 'doc', content: [{ type: 'paragraph', content }] };
  const source = {
    ...book,
    textPresets,
    pages: [{ id: 'first', document }],
  };

  const built = compileBookDocument(source);
  const serializedStyles = JSON.stringify(built.textStyles);
  const styles: unknown = JSON.parse(serializedStyles);

  assertTextPresetStyles(styles);

  for (const { id, style } of textPresets) {
    const resolved = resolveTextStyle({ presetId: id, overrides: {} }, styles);

    expect(Object.hasOwn(styles, id)).toBe(true);
    expect(resolved).toEqual(style);
  }

  const unresolved = resolveTextStyle({ presetId: 'toString', overrides: {} }, styles);

  expect(unresolved).toEqual({});
});

test('rejects a service ID in a compiled index', () => {
  const styles = { 'ab.internal.mixed': {} };

  expect(() => assertTextPresetStyles(styles)).toThrow('textStyles.ab.internal.mixed');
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
