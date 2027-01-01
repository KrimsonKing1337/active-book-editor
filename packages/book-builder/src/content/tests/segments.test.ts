import { expect, test } from 'vitest';

import type { BookParagraphNode, BookSegmentNode } from '@active-book/types';

import example from '../../../../../tests/fixtures/declarative-segments/book.json';
import mixedEffects from '../../../../../tests/fixtures/segment-effects/book.json';

import { compileBook, contentAssetPaths } from '../../bookPreparation';

import { assertContentDocument } from '../content';

const [
  forest,
  stream,
  bird,
] = example.effects;

const paragraph: BookParagraphNode = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'Текст сегмента.' }],
};

const segment: BookSegmentNode = {
  type: 'segment',
  attrs: { id: 'clearing', label: 'Поляна' },
  content: [paragraph],
};

const windowNode = {
  type: 'storyWindow',
  attrs: { id: 'note', title: 'Записка' },
  content: [paragraph],
};

const carousel = (node: unknown) => ({
  type: 'carousel',
  content: [{ type: 'carouselSlide', content: [node] }],
});

const validate = (content: unknown[]) => assertContentDocument({ type: 'doc', content });

test('builds segments, preserves their text, and emits one shared asset', () => {
  const built = compileBook(example);
  const document = built.document.pages[1].document;
  assertContentDocument(document);

  const labels = document.content.flatMap((node) => {
    return node.type === 'segment' ? [node.attrs.label] : [];
  });

  expect(labels).toEqual([
    'Выбрать сегмент 1',
    'Выбрать сегмент 2',
    'Выбрать сегмент 3',
  ]);
  expect(document.content[1]).toEqual({
    ...example.pages[1].document.content[1],
    attrs: {
      ...example.pages[1].document.content[1].attrs,
      label: 'Выбрать сегмент 1',
    },
  });
  expect(example.pages[1].document.content[1].attrs?.label).toBe('Выбрать поляну');
  const [preset] = example.textPresets;

  expect(built.document.textStyles).toEqual({ [preset.id]: preset.style });
  expect(built.document.audioEffects.map(({ id }) => id)).toEqual([
    forest.id,
    stream.id,
    bird.id,
  ]);
  expect([...built.assets.keys()]).toEqual(['assets/tone.wav']);
});

test('rejects invalid attributes, empty blocks, duplicate IDs and multiple initial segments', () => {
  expect(() => validate([{ ...segment, attrs: null }])).toThrow('content[0].attrs:');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, id: ' clearing' } }]))
    .toThrow('content[0].attrs.id:');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, label: ' ' } }]))
    .toThrow('content[0].attrs.label:');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, isInitial: 'true' } }]))
    .toThrow('content[0].attrs.isInitial:');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, effectIds: 'forest' } }]))
    .toThrow('content[0].attrs.effectIds: expected an array');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, effectIds: [''] } }]))
    .toThrow('content[0].attrs.effectIds[0]:');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, effectIds: ['forest', 'forest'] } }]))
    .toThrow('content[0].attrs.effectIds[1]: duplicate effect ID');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, audioEffectId: forest.id } }]))
    .toThrow('content[0].attrs.audioEffectId: unknown');
  expect(() => validate([{ ...segment, attrs: { ...segment.attrs, initial: true } }]))
    .toThrow('content[0].attrs.initial: unknown');
  expect(() => validate([{ ...segment, content: [] }])).toThrow('content[0].content:');
  expect(() => validate([segment, segment])).toThrow('content[1].attrs.id: duplicate segment');

  const initial = { ...segment, attrs: { ...segment.attrs, isInitial: true } };
  const alsoInitial = { ...segment, attrs: {
    ...segment.attrs,
    id: 'stream',
    isInitial: true,
  } };

  expect(() => validate([initial, alsoInitial])).toThrow('content[1].attrs.isInitial:');
});

test('rejects nested segments and window definitions at every depth', () => {
  const list = {
    type: 'bulletList',
    content: [{ type: 'listItem', content: [paragraph, segment] }],
  };

  expect(() => validate([list])).toThrow('content[0].content[0].content[1]:');
  expect(() => validate([carousel(segment)])).toThrow('content[0].content[0].content[0]:');
  expect(() => validate([paragraph, { ...windowNode, content: [segment] }]))
    .toThrow('content[1].content[0]:');

  const forbidden = [segment, windowNode];

  for (const child of forbidden) {
    expect(() => validate([{ ...segment, content: [child] }])).toThrow('content[0].content[0]:');
  }
  expect(() => validate([{ ...segment, content: [carousel(segment)] }]))
    .toThrow('content[0].content[0].content[0].content[0]: node "segment" is not allowed inside carouselSlide');
});

test('compiles segment media, slide posters and custom components without changing their attributes', () => {
  const component = { type: 'coreComponent', attrs: { name: 'Badge', package: 'fixture-parts' } };
  const slideVideo = {
    type: 'video',
    attrs: {
      src: 'assets/slide.webm',
      poster: 'assets/poster.svg',
      controls: true,
    },
  };
  const body = [
    segment.content[0],
    { type: 'image', attrs: { src: 'assets/image.svg', alt: 'Photo' } },
    { type: 'video', attrs: { src: 'assets/movie.webm' } },
    component,
    carousel(slideVideo),
  ];
  const document = { type: 'doc', content: [{ ...segment, content: body }] };
  const pages = [{ id: 'media', document }];
  const built = compileBook({
    ...example,
    pages,
    effects: [],
  });

  const compiledSegment = {
    ...segment,
    attrs: { ...segment.attrs, label: 'Выбрать сегмент 1' },
    content: body,
  };

  expect(built.document.pages[0].document.content).toEqual([compiledSegment]);
  expect(contentAssetPaths(built.document)).toEqual([
    'assets/image.svg',
    'assets/movie.webm',
    'assets/slide.webm',
    'assets/poster.svg',
  ]);
});

test('validates segment effect ownership and lifecycle against the existing catalog', () => {
  const location = 'pages[1].document.content[1].attrs.effectIds[0]';

  expect(() => compileBook({ ...example, effects: [stream, bird] })).toThrow(`${location}: unknown effect`);

  const wrongPage = { ...forest, pageIds: ['quiet'] };
  const noSource = { ...forest, options: {} };
  const autoplay = { ...forest, options: { ...forest.options, autoPlay: 'onPageEnter' } };

  const compileWithForest = (effect: unknown) => compileBook({
    ...example,
    effects: [
      effect,
      stream,
      bird,
    ],
  });


  expect(() => compileWithForest(wrongPage)).toThrow(`${location}: audio effect "${forest.id}" is not assigned`);
  expect(() => compileWithForest(noSource)).toThrow(`${location}: audio effect "${forest.id}" has no audio source`);
  expect(() => compileWithForest(autoplay)).toThrow(location);

  const manual = { ...forest, options: { src: forest.options.src } };

  expect(() => compileWithForest(manual)).not.toThrow();
});

test('checks presets, actions, and effect ownership across the full page', () => {
  expect(() => compileBook({ ...example, textPresets: [] })).toThrow('.attrs.presetId:');

  const action = {
    type: 'textAction',
    attrs: {
      id: 'play-bird',
      type: 'audio',
      effectId: forest.id,
      command: 'play',
    },
  };
  const trigger = {
    type: 'text',
    text: 'Послушать птицу',
    marks: [action],
  };
  const phrase = { type: 'paragraph', content: [trigger] };
  const withAudio = {
    ...segment,
    attrs: { ...segment.attrs, effectIds: [forest.id] },
    content: [phrase],
  };
  const actionLocation = 'content[1].content[0].content[0].marks[0].attrs';

  expect(() => validate([paragraph, withAudio]))
    .toThrow(`${actionLocation}.effectId: audio effect "${forest.id}" is already assigned`);
  expect(() => validate([phrase, withAudio])).toThrow(`${actionLocation}.id: interactive phrase "play-bird"`);
});

test('compiles mixed segment references through the existing visual, audio and hardware catalogs', () => {
  const built = compileBook(mixedEffects);
  const {
    audioEffects,
    visualEffects,
    hardwareEffects,
  } = built.document;

  expect(audioEffects).toHaveLength(4);
  expect(visualEffects).toHaveLength(4);
  expect(hardwareEffects).toHaveLength(3);
  expect([...built.assets.keys()]).toEqual(['assets/tone.wav']);
  expect(built.definitions).toEqual([expect.objectContaining({ definitionId: 'custom.frame/fixture-parts/Native' })]);
  const expectedContent = mixedEffects.pages[0].document.content.map((node) => {
    if (node.type !== 'segment') {
      return node;
    }

    return { ...node, attrs: { ...node.attrs, label: expect.stringMatching(/^Выбрать сегмент \d+$/u) } };
  });

  expect(built.document.pages[0].document.content).toEqual(expectedContent);
});

test('rejects visual and hardware references outside scope or with autoplay at the reference path', () => {
  const visual = mixedEffects.effects.find(({ name }) => name === 'Зелёный фон');
  const motor = mixedEffects.effects.find(({ name }) => name === 'Первый импульс');

  if (!visual || !motor) {
    throw new Error('Expected the visual and motor effects in the fixture');
  }

  const replaceEffect = (replacement: Record<string, unknown>) => compileBook({
    ...mixedEffects,
    effects: mixedEffects.effects.map((effectCur) => {
      return effectCur.id === replacement.id ? replacement : effectCur;
    }),
  });
  const base = 'pages[0].document.content[1].attrs.effectIds';
  const unavailable = { ...visual, pageIds: ['quiet'] };
  const automatic = { ...motor, options: { ...motor.options, autoPlay: 'onRangeEnter' } };

  expect(() => replaceEffect(unavailable)).toThrow(`${base}[2]: visual effect "${visual.id}" is not assigned`);
  expect(() => replaceEffect(automatic)).toThrow(`${base}[4]: a segment requires an effect with autoplay disabled`);

  const noMedia = {
    ...visual,
    options: {
      ...visual.options,
      params: { kind: 'image' },
    },
  };

  expect(() => replaceEffect(noMedia)).toThrow(`${base}[2]: visual effect "${visual.id}" has no visual source`);
});
