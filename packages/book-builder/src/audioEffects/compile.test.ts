import { expect, test } from 'vitest';

import type { AuthoredAudioEffect } from '@active-book/types';

import { compileBook } from '../bookPreparation';
import { isBookDocument } from '../book';

const source = 'assets/аудио/гром #?%.wav';
const audio: AuthoredAudioEffect = {
  id: '71044506-142c-41b9-b938-273a8600289a',
  name: 'Гром',
  kind: 'audio',
  pageIds: ['middle'],
  options: { src: source },
};

const book = {
  type: 'book',
  textPresets: [],
  effectFolders: [],
  pages: [
    'opening',
    'middle',
    'ending',
  ].map((id) => ({
    id,
    document: { type: 'doc', content: [{ type: 'paragraph' }] },
  })),
  effects: [audio],
};

test('keeps audio parameters and IDs, projects pages and encodes a shared resource once', () => {
  const range: AuthoredAudioEffect = {
    ...audio,
    id: 'b6f705f1-9757-4f3f-938e-9863265a6613',
    pageIds: ['ending', 'opening'],
    options: {
      ...audio.options,
      autoPlay: 'onPageEnter',
      delay: 150,
      stopBy: 150,
      relativeVolume: 200,
      fadeOut: true,
      waitTillTheEnd: true,
    },
  };
  const input = { ...book, effects: [audio, range] };
  const loaded: unknown = JSON.parse(JSON.stringify(input));
  const { document, assets } = compileBook(loaded);

  expect(isBookDocument(loaded)).toBe(true);
  expect([...assets.keys()]).toEqual([source]);
  expect(document.audioEffects[0]).toEqual({
    id: audio.id,
    src: './assets/%D0%B0%D1%83%D0%B4%D0%B8%D0%BE/%D0%B3%D1%80%D0%BE%D0%BC%20%23%3F%25.wav',
    lifetime: { type: 'range', range: [{ from: 2, to: 2 }] },
  });
  expect(document.audioEffects[1]).toEqual({
    ...range.options,
    id: range.id,
    src: document.audioEffects[0].src,
    lifetime: { type: 'range', range: [{ from: 1, to: 1 }, { from: 3, to: 3 }] },
  });
  expect(loaded).toEqual(input);
});

test.each([
  ['src', 'assets/../outside.wav'],
  ['src', 'https://'],
  ['delay', -1],
  ['stopBy', Infinity],
  ['stopBy', '200'],
  ['relativeVolume', 201],
  ['relativeVolume', -1],
  ['relativeVolume', NaN],
  ['relativeVolume', Infinity],
  ['type', 'voice'],
  ['autoPlay', true],
  ['autoPlay', 'always'],
  ['playOnLoad', true],
  ['fadeIn', 50],
  ['format', Array(1)],
  ['onPlay', () => {}],
])('rejects invalid audio option %s', (field, value) => {
  const options = { ...audio.options, [field]: value };
  expect(() => compileBook({ ...book, effects: [{ ...audio, options }] }))
    .toThrow(new RegExp(`Гром.*${audio.id}.*\\.options\\.${field}`));
});

test('an unset source is editable and creates one warning only when assigned', () => {
  const empty = { ...audio, options: { src: '' } };
  expect(isBookDocument({ ...book, effects: [empty] })).toBe(true);
  const { warnings, document } = compileBook({ ...book, effects: [empty] });
  expect(warnings).toEqual([expect.objectContaining({ effectId: audio.id, name: audio.name })]);
  expect(document.audioEffects).toEqual([]);
  expect(compileBook({ ...book, effects: [{ ...empty, pageIds: [] }] }).warnings).toEqual([]);
});
