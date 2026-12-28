import { expect, test } from 'vitest';

import type { AuthoredEffect } from '@active-book/types';

import { readBookDocument } from '@active-book/book-builder/book';
import { compileBookDocument } from '@active-book/book-builder/bookPreparation';

import example from '@root/tests/fixtures/text-audio-actions.json';

import { extendEffectScopes, preparePageChange } from '../pageChanges';

import { scopeEffect, structureBook } from './structureFixture';

test('append and insert at either edge leave assignments and grouping intact', () => {
  const book = structureBook([
    'A',
    'B',
    'C',
    'D',
  ], [scopeEffect(['B', 'C'])]);

  const appended = preparePageChange(book, { kind: 'append', newPageId: 'E' });
  expect(appended?.book.pages.map(({ id }) => id)).toEqual([
    'A',
    'B',
    'C',
    'D',
    'E',
  ]);
  expect(appended?.selectPageId).toBe('E');

  const positions = [appended];

  for (const target of [
    'A',
    'B',
    'D',
  ]) {
    positions.push(preparePageChange(book, {
      kind: 'insert',
      pageId: target,
      newPageId: 'X',
    }));
  }

  for (const result of positions) {
    expect(result?.book.effects).toBe(book.effects);
    expect(result?.summary.consequences).toEqual([]);
  }
});

test('inserting inside a range creates a gap without assigning the inserted page', () => {
  const effect = scopeEffect([
    'D',
    'B',
    'C',
  ]);
  const book = structureBook([
    'A',
    'B',
    'C',
    'D',
  ], [effect]);
  const result = preparePageChange(book, {
    kind: 'insert',
    pageId: 'C',
    newPageId: 'X',
  });

  expect(result?.book.effects[0]).toBe(effect);
  expect(result?.summary.consequences).toEqual([
    {
      id: effect.id,
      name: effect.name,
      kind: effect.kind,
      change: 'grouping',
      before: { ranges: [{ from: 2, to: 4 }], groups: [
        [
          'B',
          'C',
          'D',
        ],
      ] },
      after: { ranges: [{ from: 2, to: 2 }, { from: 4, to: 5 }], groups: [['B'], ['C', 'D']] },
    },
  ]);
  expect(book.pages.map(({ id }) => id)).toEqual([
    'A',
    'B',
    'C',
    'D',
  ]);
});

test('reordering by position alone or permuting members within a group has no effect', () => {
  const book = structureBook([
    'X',
    'A',
    'B',
    'Y',
  ], [scopeEffect(['A', 'B']), scopeEffect(['Y'])]);
  const swapMembers = preparePageChange(book, {
    kind: 'move',
    pageId: 'A',
    direction: 1,
  });
  expect(swapMembers?.summary.consequences).toEqual([]);

  const singletons = structureBook([
    'A',
    'B',
    'X',
  ], [scopeEffect(['A', 'X'])]);
  const renumbered = preparePageChange(singletons, {
    kind: 'move',
    pageId: 'B',
    direction: -1,
  });
  expect(renumbered?.summary.consequences).toHaveLength(1);

  const single = structureBook([
    'A',
    'B',
    'X',
  ], [scopeEffect(['A'])]);
  const moveSingleton = preparePageChange(single, {
    kind: 'move',
    pageId: 'A',
    direction: 1,
  });
  expect(moveSingleton?.summary.consequences).toEqual([]);
});

test('moving one unassigned separator can regroup, split and merge several effects', () => {
  const regrouped = scopeEffect([
    'A',
    'B',
    'C',
    'D',
  ]);
  const split = scopeEffect(['A', 'B']);
  const merged = scopeEffect(['B', 'C']);
  const book = structureBook([
    'A',
    'B',
    'X',
    'C',
    'D',
  ], [
    regrouped,
    split,
    merged,
  ]);
  const result = preparePageChange(book, {
    kind: 'move',
    pageId: 'X',
    direction: -1,
  });

  expect(result?.book.effects).toBe(book.effects);
  expect(result?.summary.consequences.map(({
    id,
    before,
    after,
  }) => [
    id,
    before.groups,
    after.groups,
  ])).toEqual([
    [
      regrouped.id,
      [['A', 'B'], ['C', 'D']],
      [
        ['A'],
        [
          'B',
          'C',
          'D',
        ],
      ],
    ],
    [
      split.id,
      [['A', 'B']],
      [['A'], ['B']],
    ],
    [
      merged.id,
      [['B'], ['C']],
      [['B', 'C']],
    ],
  ]);
});

test('deletion only reports changes to surviving groups or effects that lose every page', () => {
  const book = structureBook([
    'A',
    'B',
    'X',
    'C',
    'D',
  ], [
    scopeEffect(['A', 'B']),
    scopeEffect([
      'A',
      'B',
      'X',
      'C',
      'D',
    ]),
    scopeEffect(['B', 'C']),
    scopeEffect(['X']),
  ]);
  const withoutX = preparePageChange(book, { kind: 'delete', pageId: 'X' });
  const effects = book.effects.map((effect) => {
    return { ...effect, pageIds: effect.pageIds.filter((id) => id !== 'X') };
  });

  expect(withoutX?.book.effects).toEqual(effects);
  expect(withoutX?.removedPage).toEqual({ id: 'X', fallbackId: 'C' });
  expect(withoutX?.summary.consequences.map(({
    id,
    change,
    after,
  }) => [
    id,
    change,
    after.groups,
  ])).toEqual([
    [
      book.effects[2].id,
      'grouping',
      [['B', 'C']],
    ],
    [
      book.effects[3].id,
      'unassigned',
      [],
    ],
  ]);

  const unusedSeparator = structureBook([
    'A',
    'X',
    'C',
  ], [scopeEffect(['A', 'C'])]);
  const deleteSeparator = preparePageChange(unusedSeparator, { kind: 'delete', pageId: 'X' });
  expect(deleteSeparator?.summary.consequences.map(({ change }) => change)).toEqual(['grouping']);

  const deleteEdge = preparePageChange(book, { kind: 'delete', pageId: 'A' });
  expect(deleteEdge?.summary.consequences).toEqual([]);
  expect(preparePageChange(structureBook(['last']), { kind: 'delete', pageId: 'last' })).toBeNull();
});

test('a copy contains independent content and retains references without inheriting effects', () => {
  const book = structureBook(['A', 'B'], [scopeEffect(['A', 'B'])]);
  book.pages[0].document.content?.push({
    type: 'image',
    attrs: { src: 'assets/cover.png', alt: 'Cover' },
  });
  const result = preparePageChange(book, {
    kind: 'copy',
    pageId: 'A',
    newPageId: 'A-copy',
  });
  const copy = result?.book.pages[1];

  expect(copy?.id).toBe('A-copy');
  expect(copy?.document).toEqual(book.pages[0].document);
  expect(copy?.document.content?.[1].attrs).not.toBe(book.pages[0].document.content?.[1].attrs);
  expect(copy?.document.content?.[1].attrs?.src).toBe('assets/cover.png');
  expect(result?.book.effects).toBe(book.effects);
  expect(result?.summary.copyWithoutEffects).toBe(true);
  expect(result?.summary.consequences).toHaveLength(1);
  expect(preparePageChange(book, {
    kind: 'copy',
    pageId: 'A',
    newPageId: 'B',
  })).toBeNull();
});

test('copies text and window actions without inheriting audio actions or effect assignments', () => {
  const book = readBookDocument(example);
  const source = book.pages[0].document;
  const windowMark = {
    type: 'textAction',
    attrs: {
      id: 'open-note',
      type: 'openWindow',
      windowId: 'note',
    },
  };
  const windowText = {
    type: 'text',
    text: 'Open note',
    marks: [windowMark],
  };

  const windowAction = { type: 'paragraph', content: [windowText] };
  const definition = {
    type: 'storyWindow',
    attrs: { id: 'note', title: 'Note' },
    content: [{ type: 'paragraph' }],
  };

  source.content?.push(windowAction, definition);
  const original = structuredClone(source);
  const result = preparePageChange(book, {
    kind: 'copy',
    pageId: book.pages[0].id,
    newPageId: 'copy',
  });

  expect(() => readBookDocument(result?.book)).not.toThrow();
  const copy = result?.book.pages[1].document;
  const firstText = copy?.content?.[0].content?.[0];
  const originalMarks = original.content?.[0].content?.[0].marks;
  const formatting = originalMarks?.filter(({ type }) => type !== 'textAction');

  expect(firstText?.marks).toEqual(formatting);
  expect(copy?.content?.slice(-2)).toEqual([windowAction, definition]);
  expect(source).toEqual(original);
  expect(result?.book.effects).toBe(book.effects);
});

test('copies the last page even when it has no following page', () => {
  const effect = scopeEffect(['B']);
  const book = structureBook(['A', 'B'], [effect]);

  const result = preparePageChange(book, {
    kind: 'copy',
    pageId: 'B',
    newPageId: 'B-copy',
  });

  expect(result?.book.pages.map(({ id }) => id)).toEqual([
    'A',
    'B',
    'B-copy',
  ]);
  expect(result?.book.pages[2].document).toEqual(book.pages[1].document);
  expect(result?.book.pages[2].document).not.toBe(book.pages[1].document);
  expect(result?.book.effects).toBe(book.effects);
  expect(result?.summary.copyWithoutEffects).toBe(true);
  expect(result?.summary.consequences).toEqual([]);
});

test('copies the only page of a book', () => {
  const book = structureBook(['A']);

  const result = preparePageChange(book, {
    kind: 'copy',
    pageId: 'A',
    newPageId: 'A-copy',
  });

  expect(result?.book.pages).toHaveLength(2);
  expect(result?.book.pages[1].document).toEqual(book.pages[0].document);
  expect(result?.book.pages[1].document).not.toBe(book.pages[0].document);
  expect(result?.selectPageId).toBe('A-copy');
  expect(result?.summary.copyWithoutEffects).toBe(false);
});

test('extending scopes from either neighbor is atomic and idempotent', () => {
  const inherited = ['A', 'C'];
  const visual: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'visual',
    name: 'Затемнение',
    pageIds: inherited,
    options: {
      definitionId: 'builtin.background',
      params: { kind: 'background' },
      placement: { region: 'storyViewport' },
      depth: { plane: 'background' },
    },
  };
  const audio: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'audio',
    name: 'Речь',
    pageIds: ['A'],
    options: { src: 'assets/line.wav' },
  };
  const flashlight: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'flashlight',
    name: 'Свет',
    pageIds: ['C'],
    options: { duration: 100 },
  };
  const book = structureBook([
    'A',
    'B',
    'C',
  ], [
    scopeEffect(inherited),
    visual,
    audio,
    flashlight,
  ]);

  const previous = extendEffectScopes(book, { pageId: 'B', direction: -1 });
  const next = extendEffectScopes(previous, { pageId: 'B', direction: 1 });
  expect(next.effects.map(({ pageIds }) => pageIds)).toEqual([
    [
      'A',
      'C',
      'B',
    ],
    [
      'A',
      'C',
      'B',
    ],
    ['A', 'B'],
    ['C', 'B'],
  ]);
  expect(next.effects.map(({ id, options }) => ({ id, options })))
    .toEqual(book.effects.map(({ id, options }) => ({ id, options })));
  expect(extendEffectScopes(next, { pageId: 'B', direction: 1 })).toBe(next);
  expect(extendEffectScopes(next, { pageId: 'B', direction: -1 })).toBe(next);
  expect(extendEffectScopes(next, { pageId: 'A', direction: -1 })).toBe(next);
});

test('a confirmed proposal serializes and compiles into the current Reader ranges', () => {
  const effect = scopeEffect([
    'B',
    'C',
    'D',
  ]);
  const book = structureBook([
    'A',
    'B',
    'C',
    'D',
  ], [effect]);
  const proposed = preparePageChange(book, {
    kind: 'insert',
    pageId: 'C',
    newPageId: 'X',
  });

  const saved = readBookDocument(JSON.parse(JSON.stringify(proposed?.book)));
  const compiled = compileBookDocument(saved);
  expect(compiled.hardwareEffects).toEqual([
    {
      id: effect.id,
      type: 'vibration',
      duration: 50,
      lifetime: { type: 'range', range: [{ from: 2, to: 2 }, { from: 4, to: 5 }] },
    },
  ]);
});
