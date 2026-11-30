import assert from 'node:assert/strict';

import { test } from 'vitest';

import type { FrameEffect } from '../effects';

import { draftToVisual } from '../visualEffects';
import { isBookDocument } from '../book';
import { normalizeSpecializedEffects } from '../effects/utils';

import { compileBookDocument, compilePageDocument } from './compileBookDocument';

const vibration = {
  id: 'v',
  type: 'vibration',
  slug: 'Толчок',
  options: {
    duration: 250,
    delay: 300,
    autoPlay: 'onPageEnter',
  },
};

const flashlight = {
  id: 'f',
  type: 'flashlight',
  slug: 'Вспышка',
  lifetime: { type: 'range', range: [{ from: 1, to: 1 }, { from: 3, to: 3 }] },
  options: {
    duration: 200,
    delay: 0,
    withFrameShadow: true,
    speed: 150,
  },
};

const bookWithHardware = (pageEffects: unknown) => {
  const content = [{ type: 'paragraph' }];

  return {
    type: 'book',
    pages: [
      { id: 'one', document: {
        type: 'doc',
        attrs: { pageEffects },
        content,
      } },
      { id: 'two', document: { type: 'doc', content } },
      { id: 'three', document: { type: 'doc', content } },
    ],
    visualEffects: [],
  };
};

test('compiles hardware once for the book and keeps the authored groups intact', () => {
  const book = bookWithHardware({ vibration: [vibration], flashlight: [flashlight] });
  const saved = JSON.parse(JSON.stringify(book));

  assert.equal(isBookDocument(saved), true);
  assert.deepEqual(normalizeSpecializedEffects(saved.pages[0].document.attrs.pageEffects), {
    vibration: [vibration],
    flashlight: [{ ...flashlight, options: { ...flashlight.options, autoPlay: 'never' } }],
  });

  const built = compileBookDocument(saved);

  assert.deepEqual(built.hardwareEffects, [
    {
      type: 'vibration',
      id: 'v',
      lifetime: { type: 'page', page: 1 },
      ...vibration.options,
    },
    {
      type: 'flashlight',
      id: 'f',
      lifetime: flashlight.lifetime,
      ...flashlight.options,
      autoPlay: 'never',
    },
  ]);
  assert.deepEqual(built.pages[0].document.attrs, {});
  assert.deepEqual(saved, book);
});

test('resolves an explicit owning page ID to its one-based position', () => {
  const scoped = { ...vibration, lifetime: { type: 'page', page: 'one' } };
  const built = compileBookDocument(bookWithHardware({ vibration: [scoped] }));

  assert.deepEqual(built.hardwareEffects[0].lifetime, { type: 'page', page: 1 });
});

test.each([
  [{ ...vibration, options: { ...vibration.options, playOnLoad: true } }, /options.playOnLoad: use autoPlay/],
  [{ ...vibration, options: { ...vibration.options, autoPlay: true } }, /invalid hardware effect/],
  [{ ...vibration, options: { ...vibration.options, autoPlay: 'always' } }, /invalid hardware effect/],
  [{ ...vibration, lifetime: { type: 'range', range: [{ from: 3, to: 2 }] } }, /invalid hardware effect/],
  [{ ...vibration, lifetime: { type: 'range', range: [{ from: 1, to: 4 }] } }, /exceeds the number of pages/],
  [{ ...vibration, lifetime: { type: 'page', page: 'two' } }, /expected the owning page ID/],
])('rejects invalid authored hardware on load and build', (effect, error) => {
  const book = bookWithHardware({ vibration: [effect] });

  assert.equal(isBookDocument(book), false);
  assert.throws(() => compileBookDocument(book), error);
});

test.each([
  'never',
  'onRangeEnter',
  'onPageEnter',
])('preserves %s for both hardware effect types', (autoPlay) => {
  const book = bookWithHardware({
    vibration: [{ ...vibration, options: { ...vibration.options, autoPlay } }],
    flashlight: [{ ...flashlight, options: { ...flashlight.options, autoPlay } }],
  });

  assert.equal(isBookDocument(book), true);

  const built = compileBookDocument(book);

  assert.deepEqual(built.hardwareEffects.map((effectCur) => effectCur.autoPlay), [autoPlay, autoPlay]);
});

test('rejects invalid flashlight autoplay and lifetime on load and build', () => {
  const invalidEffects = [
    { ...flashlight, options: { ...flashlight.options, autoPlay: null } },
    { ...flashlight, options: { ...flashlight.options, playOnLoad: false } },
    { ...flashlight, lifetime: null },
  ];

  for (const effectCur of invalidEffects) {
    const book = bookWithHardware({ flashlight: [effectCur] });

    assert.equal(isBookDocument(book), false);
    assert.throws(() => compileBookDocument(book));
  }
});

test('rejects a duplicate hardware ID shared by the two devices', () => {
  const book = bookWithHardware({ vibration: [vibration], flashlight: [{ ...flashlight, id: 'v' }] });

  assert.equal(isBookDocument(book), false);
  assert.throws(() => compileBookDocument(book), /duplicate hardware effect ID/);
});

test('an empty paragraph compiles with no page-level runtime effects', () => {
  assert.deepEqual(compilePageDocument({
    type: 'doc',
    content: [{ type: 'paragraph' }],
  }), {
    type: 'doc',
    attrs: {},
    content: [{ type: 'paragraph' }],
  });
});

test('preserves independent frame layers, masks and component references in compiled JSON', () => {
  const frame: FrameEffect[] = [
    {
      id: 'shadow',
      depth: {
        plane: 'belowNarrative',
        order: 3,
      },
      type: 'frame',
      kind: 'shadow',
      slug: 'Shadow',
      options: {
        shadow: {
          id: 'shadow-1',
          sides: ['left', 'right'],
          style: { zIndex: 3 },
        },
      },
    },
    {
      id: 'text',
      depth: {
        plane: 'aboveNarrative',
        order: 7,
      },
      type: 'frame',
      kind: 'text',
      slug: 'Text',
      options: {
        text: {
          id: 'text-1',
          leftText: 'Left',
          rightText: 'Right',
          style: { zIndex: 7 },
        },
      },
    },
    {
      id: 'component',
      visibility: { sides: ['top', 'bottom'] },
      depth: {
        plane: 'aboveNarrative',
        order: 5,
      },
      type: 'frame',
      kind: 'component',
      slug: 'Component',
      options: {
        component: {
          package: 'custom-effects',
          name: 'Smoke',
        },
        style: { zIndex: 5 },
      },
    },
  ];
  const visualEffects = frame.map((draft) => draftToVisual({
    draft,
    pageId: 'owner',
  }));
  const document = {
    type: 'doc',
    attrs: { visualEffects },
    content: [{ type: 'paragraph' }],
  };
  const book = {
    type: 'book',
    pages: [
      {
        id: 'owner',
        document,
      },
    ],
    visualEffects: [],
  };
  const saved = JSON.parse(JSON.stringify(book));
  const built = compileBookDocument(saved);
  assert.deepEqual(built.visualEffects.map((cur) => cur.effect.id), [
    'shadow',
    'text',
    'component',
  ]);
  assert.deepEqual(built.visualEffects.map((cur) => cur.effect.depth), [
    {
      plane: 'belowNarrative',
      order: 3,
    },
    {
      plane: 'aboveNarrative',
      order: 7,
    },
    {
      plane: 'aboveNarrative',
      order: 5,
    },
  ]);
  assert.deepEqual(built.visualEffects[2].effect.visibility, {
    sides: ['top', 'bottom'],
  });
  assert.equal(built.visualEffects[2].effect.definitionId, 'custom.frame/custom-effects/Smoke');
  assert.equal(built.pages[0].document.attrs?.visualEffects, undefined);
  assert.deepEqual(saved, book);
});
