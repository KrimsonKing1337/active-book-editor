import { expect, test } from 'vitest';

import fixture from '../../../../tests/fixtures/multipage-book/book.json';

import { isBookDocument } from '../book';
import { compileBookDocument } from '../bookPreparation';

import type { VisualDraft } from './drafts';

import type { AuthoredVisualEffect } from './@types';

import { compileVisualEffects } from './compile';
import { missingVisualDefinitions } from './definitions';
import { draftToVisual, visualToDraft } from './drafts';
import type { BookDocument } from '../book';

const readFixture = () => {
  const book: unknown = structuredClone(fixture);
  if (!isBookDocument(book)) {
    throw new Error('Invalid canonical fixture');
  }

  return book;
};

const visuals = (book: BookDocument) => book.effects.filter((effect) => effect.kind === 'visual');

test('preview and builder compile identical registrations without mutating authoring data', () => {
  const book = readFixture();
  const serialized = JSON.stringify(book);
  const preview = compileVisualEffects(book);
  const compiled = compileBookDocument(book).visualEffects;
  expect(compiled.map(({ lifetime }) => lifetime)).toEqual(preview.map(({ lifetime }) => lifetime));
  expect(compiled.map(({ effect }) => effect.id)).toEqual(preview.map(({ effect }) => effect.id));
  expect(JSON.stringify(book)).toBe(serialized);
  const image = compileVisualEffects(book).find((cur) => cur.effect.id === 'fa348f7c-26d6-594d-95fa-fb1b5daf6844');
  expect(image?.effect.params.image).toHaveProperty('style.filter', 'brightness(120%)');
  expect(image?.effect.params.image).not.toHaveProperty('styleFilters');
});

test('single-page and multi-page effects follow their IDs through a reorder', () => {
  const book = readFixture();
  const memberships = book.effects.map(({ pageIds }) => pageIds);
  const last = book.pages.pop()!;
  book.pages.splice(1, 0, last);
  const built = compileVisualEffects(book);

  expect(built.find((cur) => cur.effect.id === '61ef6328-4017-5f08-b19b-d199d6aa411a')?.lifetime)
    .toEqual({ type: 'range', range: [{ from: 2, to: 2 }] });
  expect(built.find((cur) => cur.effect.id === '2bc6bc04-e035-5dfa-8f9e-ef2bf5246580')?.lifetime)
    .toEqual({ type: 'range', range: [{ from: 1, to: 1 }] });
  expect(built.find((cur) => cur.effect.id === '2e10843a-6d94-5c62-9a74-ad0cbfc3d836')?.lifetime)
    .toEqual({ type: 'range', range: [{ from: 1, to: 2 }] });
  expect(book.effects.map(({ pageIds }) => pageIds)).toEqual(memberships);
});

test.each(['background', 'frame'] as const)('ordinary %s edits preserve placement and visibility', (type) => {
  const properties = {
    id: 'stable',
    name: 'Panel',
    options: {},
  };
  let draft: VisualDraft;

  if (type === 'background') {
    draft = {
      ...properties,
      type,
      kind: 'background',
    };
  } else {
    draft = {
      ...properties,
      type,
      kind: 'component',
    };
  }

  const original = draftToVisual({
    draft,
    pageIds: ['owner'],
  });
  const visibility: AuthoredVisualEffect['options']['visibility'] = {
    mask: {
      type: 'circle',
      center: {
        x: {
          value: 50,
          unit: '%',
        },
        y: {
          value: 50,
          unit: '%',
        },
      },
      radius: {
        value: 40,
        unit: '%',
      },
    },
  };
  const placement = {
    ...original.options.placement,
    region: 'narrativeContent' as const,
  };
  const previous = {
    ...original,
    options: {
      ...original.options,
      placement,
      visibility,
      depth: {
        plane: 'aboveStoryControls' as const,
        order: 7,
      },
    },
  };
  const panel = visualToDraft(previous);
  panel.name = 'Changed';
  const edited = draftToVisual({
    draft: panel,
    pageIds: ['owner'],
    previous,
  });
  expect(edited.id).toBe('stable');
  expect(edited.options.placement).toEqual(placement);
  expect(edited.options.visibility).toEqual(visibility);
  expect(edited.options.depth).toEqual(previous.options.depth);
  expect(edited.options.params).not.toHaveProperty('layer');
  expect(edited.options.params).not.toHaveProperty('frameMask');
  expect(edited.options.params.style ?? {}).not.toHaveProperty('zIndex');
});

test('custom frame panel round trips retain native params and component identity', () => {
  const previous = visuals(readFixture()).find((cur) => cur.id === '2e10843a-6d94-5c62-9a74-ad0cbfc3d836')!;
  const panel = visualToDraft(previous);
  const edited = draftToVisual({
    draft: panel,
    previous,
    pageIds: previous.pageIds,
  });
  expect(edited).toEqual(previous);
});

test('editing scope and layout does not rewrite native custom parameters', () => {
  const previous = visuals(readFixture()).find((cur) => cur.id === '2e10843a-6d94-5c62-9a74-ad0cbfc3d836')!;
  previous.options.params = {
    kind: 'native-renderer-mode',
    component: { native: true },
    palette: ['red', 'blue'],
  };

  const panel = visualToDraft(previous);
  panel.name = 'Renamed';
  panel.depth = { plane: 'aboveNarrative', order: 4 };

  const edited = draftToVisual({
    draft: panel,
    previous,
    pageIds: [],
  });

  expect(edited.options.params).toEqual(previous.options.params);
  expect(edited.name).toBe('Renamed');
  expect(edited.pageIds).toEqual([]);
  expect(edited.options.depth).toEqual(panel.depth);

  panel.options.style = { opacity: 0.5 };

  const restyled = draftToVisual({
    draft: panel,
    previous,
    pageIds: [],
  });

  expect(restyled.options.params).toMatchObject({
    ...previous.options.params,
    style: { opacity: 0.5 },
  });
});

test.each(['image', 'video'] as const)('incomplete %s has a stable editable media item', (kind) => {
  const draft: VisualDraft = {
    id: 'media-effect',
    type: 'background',
    name: 'Media',
    kind,
    options: {},
  };
  const description = draftToVisual({
    draft,
    pageIds: [],
  });
  const panel = visualToDraft(description);

  expect(panel.options).toHaveProperty(kind, { id: description.id, src: '' });
  expect(visualToDraft(description)).toEqual(panel);
  expect(description.options.params).not.toHaveProperty(kind);
});

test('known custom definitions are not reported as missing', () => {
  const book = readFixture();
  const customRegistration = compileVisualEffects(book).find((registrationCur) => {
    return registrationCur.effect.definitionId.startsWith('custom.');
  });

  if (!customRegistration) {
    throw new Error('Fixture must contain a custom visual effect');
  }

  const definitionId = customRegistration.effect.definitionId;
  const customDefinition = {
    id: definitionId,
    defaultParams: {},
    Renderer: () => null,
  };

  expect(missingVisualDefinitions([customRegistration], [customDefinition])).toEqual([]);
  expect(missingVisualDefinitions([customRegistration], [])).toEqual([definitionId]);
});

test('native instance parameters survive compilation alongside presentation options', () => {
  const book = readFixture();
  const native = visuals(book).find((cur) => cur.id === '2e10843a-6d94-5c62-9a74-ad0cbfc3d836')!;
  native.options.params = {
    speed: 12,
    palette: ['red', 'blue'],
  };
  expect(isBookDocument(book)).toBe(true);
  const built = compileBookDocument(book).visualEffects.find((cur) => cur.effect.id === native.id);
  expect(built?.effect.params).toEqual(native.options.params);
});

test.each(['background', 'frame'] as const)('shared %s placement metadata round trips all regions', (type) => {
  const properties = {
    id: 'region',
    name: 'Region',
    options: {},
  };
  let draft: VisualDraft;

  if (type === 'background') {
    draft = {
      ...properties,
      type,
      kind: 'background',
    };
  } else {
    draft = {
      ...properties,
      type,
      kind: 'component',
    };
  }

  const initial = draftToVisual({
    draft,
    pageIds: ['owner'],
  });
  let defaultRegion = 'storyViewport';

  if (type === 'frame') {
    defaultRegion = 'storyViewportFrame';
  }
  expect(initial.options.placement).toEqual({ region: defaultRegion });
  for (const region of [
    'application',
    'story',
    'storyViewport',
    'narrativeFrame',
    'storyViewportFrame',
    'toolbar',
    'toolbarFrame',
    'narrativeViewport',
    'narrativeContent',
  ] as const) {
    const panel = visualToDraft(initial);
    panel.placement = {
      region,
      anchor: 'bottom-right',
      offset: {
        x: {
          value: -12,
          unit: 'px',
        },
        y: {
          value: 5,
          unit: '%',
        },
      },
      scale: 0.8,
      rotate: 12,
    };
    panel.depth = {
      plane: 'aboveStoryControls',
      order: -4,
    };
    const edited = draftToVisual({
      draft: panel,
      previous: initial,
      pageIds: ['owner'],
    });
    expect(edited.options.placement).toEqual(panel.placement);
    expect(edited.options.depth).toEqual(panel.depth);
    expect(edited.options.params).not.toHaveProperty('placement');
    expect(draftToVisual({
      draft: visualToDraft(edited),
      previous: edited,
      pageIds: ['owner'],
    })).toEqual(edited);
  }
});

test('rectangle, mask and plane are independent and removing sides never changes region', () => {
  const draft: VisualDraft = {
    id: 'mask',
    type: 'frame',
    kind: 'component',
    name: 'Mask',
    options: {},
    placement: { region: 'storyViewportFrame' },
    visibility: {
      sides: ['left', 'bottom'],
      frameWidth: {
        value: 20,
        unit: 'px',
      },
    },
    depth: {
      plane: 'aboveNarrative',
      order: 4,
    },
  };
  const previous = draftToVisual({
    draft,
    pageIds: ['owner'],
  });
  const panel = visualToDraft(previous);
  panel.placement = { region: 'toolbarFrame' };
  const edited = draftToVisual({
    draft: panel,
    previous,
    pageIds: ['owner'],
  });
  expect(edited.options.visibility).toEqual(draft.visibility);
  expect(edited.options.depth).toEqual(draft.depth);
  panel.visibility = {};
  const unmasked = draftToVisual({
    draft: panel,
    previous: edited,
    pageIds: ['owner'],
  });
  expect(unmasked.options.placement.region).toBe('toolbarFrame');
  expect(unmasked.options.visibility).toEqual({});
});

test('minimal application placement compiles and old coordinate descriptions are rejected', () => {
  const book = readFixture();
  const registration = visuals(book)[0];
  registration.options.placement = { region: 'application' };
  delete registration.options.visibility;
  registration.options.depth = { plane: 'aboveStoryControls' };
  expect(isBookDocument(book)).toBe(true);
  const built = compileBookDocument(book).visualEffects.find((cur) => cur.effect.id === registration.id);
  expect(built?.effect.placement).toEqual({ region: 'application' });
  const bad = JSON.parse(JSON.stringify(book));
  bad.effects[0].options.placement.coordinates = 'story';
  expect(isBookDocument(bad)).toBe(false);
  const badTransform = JSON.parse(JSON.stringify(book));
  badTransform.effects[0].options.placement.scale = 'large';
  expect(isBookDocument(badTransform)).toBe(false);
});

test('every frame region is a rectangle without implicit masks or legacy aliases', () => {
  const book = readFixture();
  for (const region of [
    'storyViewportFrame',
    'narrativeFrame',
    'toolbarFrame',
    'toolbar',
  ] as const) {
    const authored = visuals(book)[0];
    authored.options.placement = { region };
    authored.options.visibility = {};
    expect(isBookDocument(book)).toBe(true);
    expect(draftToVisual({
      draft: visualToDraft(authored),
      previous: authored,
      pageIds: authored.pageIds,
    })).toEqual(authored);
  }
  const invalid = JSON.parse(JSON.stringify(book));
  invalid.effects[0].options.placement.region = 'frame';
  expect(isBookDocument(invalid)).toBe(false);
  const badWidth = JSON.parse(JSON.stringify(book));
  badWidth.effects[0].options.visibility = {
    sides: ['left'],
    frameWidth: {
      value: -1,
      unit: 'px',
    },
  };
  expect(isBookDocument(badWidth)).toBe(false);
});

test('asymmetric side widths survive editing, serialization and builder validation', () => {
  const book = readFixture();
  const authored = visuals(book)[0];
  const width = {
    top: { value: 12, unit: 'px' as const },
    right: { value: 24, unit: 'px' as const },
    bottom: { value: 8, unit: 'px' as const },
    left: { value: 5, unit: '%' as const },
  };
  authored.options.placement = { region: 'toolbarFrame' };
  authored.options.visibility = {
    sides: [
      'top',
      'right',
      'bottom',
      'left',
    ],
    frameWidth: width,
  };

  expect(isBookDocument(book)).toBe(true);
  const draft = visualToDraft(authored);
  const saved = draftToVisual({
    draft,
    previous: authored,
    pageIds: ['owner'],
  });
  expect(saved.options.visibility?.frameWidth).toEqual(width);
  expect(compileBookDocument(book).visualEffects.find((cur) => cur.effect.id === authored.id)
    ?.effect.visibility?.frameWidth).toEqual(width);

  const invalid = JSON.parse(JSON.stringify(book));
  invalid.effects[0].options.visibility.frameWidth.left.value = -1;
  expect(isBookDocument(invalid)).toBe(false);

  const missingSide = JSON.parse(JSON.stringify(book));
  delete missingSide.effects[0].options.visibility.frameWidth.bottom;
  expect(isBookDocument(missingSide)).toBe(false);
});

const autoplayModes = [
  'never',
  'onRangeEnter',
  'onPageEnter',
] as const;

test('accepts a visual description without an explicit autoplay mode', () => {
  const description = visuals(readFixture())[0];
  Reflect.deleteProperty(description.options, 'autoPlay');

  expect(isBookDocument({ ...readFixture(), effects: [description] })).toBe(true);
});

test.each(autoplayModes)('preserves autoplay %s through editing and compilation', (autoPlay) => {
  const book = readFixture();
  const description = visuals(book).find(({ id }) => id === 'eb5b5894-9f1d-5e52-a2cb-51dd49e8f44d')!;
  description.options.autoPlay = autoPlay;
  expect(isBookDocument({ ...readFixture(), effects: [description] })).toBe(true);

  const draft = visualToDraft(description);
  expect(draft.autoPlay).toBe(autoPlay);
  const edited = draftToVisual({
    draft,
    pageIds: [book.pages[0].id],
    previous: description,
  });
  expect(edited.options.autoPlay).toBe(autoPlay);
  const built = compileBookDocument(book).visualEffects.find(({ effect }) => effect.id === description.id);
  expect(built?.effect.autoPlay).toBe(autoPlay);
});

const invalidAutoplay = [
  true,
  false,
  'always',
  null,
];

test.each(invalidAutoplay)('rejects invalid visual autoplay %s', (autoPlay) => {
  const book = readFixture();
  const description = visuals(book).find(({ id }) => id === 'eb5b5894-9f1d-5e52-a2cb-51dd49e8f44d')!;
  Object.assign(description.options, { autoPlay });
  expect(isBookDocument({ ...readFixture(), effects: [description] })).toBe(false);
  expect(() => compileBookDocument(book)).toThrow(/\.autoPlay/);
});

test('rejects the removed nested background-video autoPlay setting', () => {
  const book = readFixture();
  const description = visuals(book).find(({ id }) => id === 'eb5b5894-9f1d-5e52-a2cb-51dd49e8f44d')!;
  const video = description.options.params.video as Record<string, unknown>;
  video.autoPlay = true;
  expect(() => compileBookDocument(book)).toThrow(/\.autoPlay/);
});
