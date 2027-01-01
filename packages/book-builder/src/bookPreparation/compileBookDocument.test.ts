import { expect, test } from 'vitest';

import type { AuthoredEffect } from '@active-book/types';

import { projectPageIds } from '../authoredEffects';
import { isBookDocument } from '../book';

import { compileBook } from './compileBookDocument';

const vibration: AuthoredEffect = {
  id: '6d79bfcf-a612-426c-8c77-b529821f3817',
  name: 'Импульс',
  kind: 'vibration',
  pageIds: ['one'],
  options: { duration: 250, autoPlay: 'onPageEnter' },
};

const flashlight: AuthoredEffect = {
  id: '535a12aa-59ae-4f62-ba60-fa9580a3f265',
  name: vibration.name,
  kind: 'flashlight',
  pageIds: ['three', 'one'],
  options: {
    duration: 200,
    delay: 30,
    withFrameShadow: true,
    speed: 150,
  },
};

const visual: AuthoredEffect = {
  id: '96426a2a-cca4-4276-9602-9e8ae084fbd0',
  name: 'Фон',
  kind: 'visual',
  pageIds: ['one', 'two'],
  options: {
    definitionId: 'builtin.background',
    params: { kind: 'background', style: { backgroundColor: 'red' } },
    placement: { region: 'storyViewport' },
    depth: { plane: 'background', order: 2 },
  },
};

const book = {
  type: 'book',
  textPresets: [],
  effectFolders: [],
  pages: [
    'one',
    'two',
    'three',
  ].map((id) => ({
    id,
    document: { type: 'doc', content: [{ type: 'paragraph' }] },
  })),
  effects: [
    vibration,
    flashlight,
    visual,
  ],
};

test('derives maximum ordered intervals for unordered, empty and rearranged page membership', () => {
  expect(projectPageIds([
    'a',
    'b',
    'c',
    'd',
    'e',
  ], [
    'e',
    'a',
    'b',
  ]))
    .toEqual([{ from: 1, to: 2 }, { from: 5, to: 5 }]);
  expect(projectPageIds([
    'a',
    'e',
    'b',
    'c',
  ], [
    'b',
    'a',
    'e',
  ])).toEqual([{ from: 1, to: 3 }]);
  expect(projectPageIds(['a', 'b'], [])).toEqual([]);
  expect(projectPageIds(['a'], ['a'])).toEqual([{ from: 1, to: 1 }]);
});

test('publishes runtime-only data with the same hardware UUIDs', () => {
  const saved: unknown = JSON.parse(JSON.stringify(book));
  expect(isBookDocument(saved)).toBe(true);
  const { document, warnings } = compileBook(saved);
  expect(warnings).toEqual([]);
  expect(document).not.toHaveProperty('effects');
  expect(document.hardwareEffects).toEqual([
    {
      ...vibration.options,
      id: vibration.id,
      type: 'vibration',
      lifetime: { type: 'range', range: [{ from: 1, to: 1 }] },
    },
    {
      ...flashlight.options,
      id: flashlight.id,
      type: 'flashlight',
      lifetime: { type: 'range', range: [{ from: 1, to: 1 }, { from: 3, to: 3 }] },
    },
  ]);
  expect(document.visualEffects[0].effect.id).toBe(visual.id);
  expect(document.visualEffects[0].lifetime).toEqual({ type: 'range', range: [{ from: 1, to: 2 }] });
  expect(saved).toEqual(book);
});

test.each([
  [{ id: 'old-string' }, /\.id: expected a UUID/],
  [{ name: 12 }, /\.name/],
  [{ pageIds: ['absent'] }, /unknown page ID/],
  [{ pageIds: ['one', 'one'] }, /duplicate page ID/],
  [{ lifetime: { type: 'page', page: 'one' } }, /\.lifetime: unknown/],
  [{ slug: 'old' }, /\.slug: unknown/],
  [{ options: { duration: -1 } }, /\.options.duration/],
  [{ options: { duration: 2, delay: NaN } }, /\.options.delay/],
  [{ options: { duration: 2, playOnLoad: true } }, /\.options.playOnLoad/],
  [{ options: { duration: 2, autoPlay: 'always' } }, /\.options.autoPlay/],
])('rejects invalid authored fields %#', (override, message) => {
  const input = { ...book, effects: [{ ...vibration, ...override }] };
  expect(isBookDocument(input)).toBe(false);
  expect(() => compileBook(input)).toThrow(message);
});

test.each([
  { placement: { region: ['storyViewport'] } },
  { depth: { plane: ['background'] } },
  { visibility: { sides: [['left']] } },
  { params: { kind: ['background'] } },
])('rejects visual enum values disguised as arrays %#', (override) => {
  const input = {
    ...book,
    effects: [
      {
        ...visual,
        options: { ...visual.options, ...override },
      },
    ],
  };

  expect(isBookDocument(input)).toBe(false);
  expect(() => compileBook(input)).toThrow();
});

test('UUID uniqueness spans effect kinds and ignores UUID letter case', () => {
  const input = { ...book, effects: [vibration, { ...flashlight, id: vibration.id.toUpperCase() }] };
  expect(() => compileBook(input)).toThrow(/duplicate effect UUID/);
});

test('unassigned effects keep validation and do not require assets or definitions', () => {
  const input = {
    ...book,
    effects: [
      {
        ...visual,
        pageIds: [],
        options: { ...visual.options, definitionId: 'custom.frame/not-installed/Frame' },
      },
    ],
  };

  const compilation = compileBook(input);
  expect(compilation.document.visualEffects).toEqual([]);
  expect(compilation.definitions).toEqual([]);
  expect(compilation.warnings).toEqual([]);
  expect(() => compileBook({ ...input, effects: [{ ...input.effects[0], kind: 'unknown' }] })).toThrow(/\.kind/);
});

test('assigned visual assets are checked and external URLs are kept as data', () => {
  const image = {
    ...visual,
    options: {
      ...visual.options,
      params: { kind: 'image', image: { id: 'layer', src: '' } },
    },
  };

  const compile = (src: string) => {
    return compileBook({
      ...book,
      effects: [{ ...image, options: { ...image.options, params: { kind: 'image', image: { id: 'layer', src } } } }],
    });
  };

  expect(compile('').warnings[0].effectId).toBe(image.id);
  expect(compile('').document.visualEffects).toEqual([]);
  expect(compile('assets/фон #.png').assets.keys().next().value).toBe('assets/фон #.png');
  expect(compile('https://invalid.example/asset.png').assets.size).toBe(0);
  expect(() => compile('https://')).toThrow(/\.params.image.src/);
});

test('compiling a book does not depend on its folders or an effect membership', () => {
  const id = 'a175036d-3086-4ab9-8caa-e9969303aa78';
  const organised = {
    ...book,
    effectFolders: [{ id, name: 'Погода' }],
    effects: book.effects.map((effect) => ({ ...effect, folderId: id })),
  };

  expect(compileBook(organised)).toEqual(compileBook(book));
  expect(compileBook(organised).document).not.toHaveProperty('effectFolders');
});

test.each([
  { base: 'light', accent: '#267742' },
  { base: 'dark', accent: '#ce4036' },
])('compiles the saved $base appearance', (appearance) => {
  const { document } = compileBook({ ...book, appearance });

  expect(document.appearance).toEqual(appearance);
});

test.each([
  { base: 'system', accent: '#267742' },
  { base: 'dark', accent: 'var(--anything)' },
  { base: 'dark', accent: '#xyz' },
  null,
])('rejects invalid authored appearance %j', (appearance) => {
  expect(() => compileBook({ ...book, appearance })).toThrow(/book\.appearance/u);
});
