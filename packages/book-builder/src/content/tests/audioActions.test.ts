import { expect, test } from 'vitest';

import example from '../../../../../tests/fixtures/text-audio-actions.json';

import { compileBook } from '../../bookPreparation';

import { assertContentDocument } from '../content';

const [effect] = example.effects;
const [page] = example.pages;
const [paragraph] = page.document.content;
const [play, rest] = paragraph.content;
const playMark = play.marks.at(-1)!;

test('keeps three actions and compiles one scoped controller with its original settings', () => {
  const built = compileBook(example);

  expect(built.document.pages).toEqual(example.pages);
  expect(built.document.audioEffects).toEqual([
    {
      ...effect.options,
      id: effect.id,
      src: './assets/tone.wav',
      lifetime: { type: 'range', range: [{ from: 1, to: 2 }] },
    },
  ]);
  expect([...built.assets.keys()]).toEqual(['assets/tone.wav']);
});

test('rejects invalid action fields and conflicts inside the same phrase', () => {
  const attrs = playMark.attrs;

  if (!attrs?.id) {
    throw new Error('Expected the play action in the fixture');
  }

  const phraseId = attrs.id;

  const validate = (attributes: Record<string, unknown>) => {
    const first = { ...play, marks: [playMark] };
    const nextMark = { ...playMark, attrs: { id: phraseId, ...attributes } };
    const second = { ...rest, marks: [nextMark] };

    assertContentDocument({
      type: 'doc',
      content: [{ ...paragraph, content: [first, second] }],
    });
  };

  expect(() => validate({ ...attrs, type: 'toggle' })).toThrow('.attrs.type: expected');
  expect(() => validate({ ...attrs, command: 'toggle' })).toThrow('.attrs.command: expected play, pause or stop');
  expect(() => validate({ ...attrs, command: 'stop' })).toThrow('.attrs.command: conflicting commands');
  expect(() => validate({ ...attrs, effectId: 'other' })).toThrow('.attrs.effectId: conflicting targets');
  expect(() => validate({ ...attrs, effectId: '' })).toThrow('.attrs.effectId: expected');
  expect(() => validate({ ...attrs, id: ' ' })).toThrow('.attrs.id: expected');
  expect(() => validate({ ...attrs, windowId: 'window' })).toThrow('.attrs.windowId: unknown');
  expect(() => validate({ type: 'openWindow', windowId: 'other' })).toThrow('.attrs.type: conflicting targets');
});

test('rejects duplicate audio phrase IDs across blocks', () => {
  expect(() => assertContentDocument({
    type: 'doc',
    content: [paragraph, paragraph],
  })).toThrow('content[1].content[0].marks[2].attrs.id: interactive phrase "play-forest"');
});

test('reports invalid catalog references at the mark rather than the effect', () => {
  const location = 'pages[0].document.content[0].content[0].marks[2].attrs.effectId';

  expect(() => compileBook({ ...example, effects: [] }))
    .toThrow(`${location}: unknown effect`);

  const wrongKind = {
    ...effect,
    kind: 'vibration',
    options: { duration: 100 },
  };

  expect(() => compileBook({ ...example, effects: [wrongKind] }))
    .toThrow(`${location}: effect "${effect.id}" is not an audio effect`);

  const otherPage = { ...effect, pageIds: ['trail'] };

  expect(() => compileBook({ ...example, effects: [otherPage] }))
    .toThrow(`${location}: audio effect "${effect.id}" is not assigned to page "forest"`);

  const noSource = { ...effect, options: {} };

  expect(() => compileBook({ ...example, effects: [noSource] }))
    .toThrow(`${location}: audio effect "${effect.id}" has no audio source`);
});
