import { expect, test } from 'vitest';

import example from '../../../../../tests/fixtures/story-window.json';
import mediaExample from '../../../../../tests/fixtures/story-window-media.json';

import { compileBookDocument, contentAssetPaths } from '../../bookPreparation';

import { assertContentDocument } from '../content';

const action = (id: string, windowId: string) => {
  return { type: 'textAction', attrs: {
    id,
    type: 'openWindow',
    windowId,
  } };
};

const note = action('phrase', '__proto__');
const text = (value: string) => ({ type: 'text', text: value });
const phrase = { ...text('Open'), marks: [note] };
const paragraph = { type: 'paragraph', content: [phrase] };
const definition = {
  type: 'storyWindow',
  attrs: { id: '__proto__', title: 'Details' },
  content: [{ type: 'paragraph', content: [text('Window body')] }],
};

const validate = (content: unknown[]) => assertContentDocument({ type: 'doc', content }, 'pages[2].document');

test('preserves the declarative example through compilation', () => {
  const built = compileBookDocument(example);

  expect(built.pages[0].document).toEqual(example.pages[0].document);
});

test('compiles media windows and collects sources and posters from all reachable slides', () => {
  const built = compileBookDocument(mediaExample);
  const { content } = mediaExample.pages[0].document;

  expect(built.pages[0].document.content).toEqual(content.slice(0, -1));
  expect(contentAssetPaths(built)).toEqual([
    'assets/wide.svg',
    'assets/portrait.svg',
    'assets/movie.webm',
    'assets/video-poster.svg',
    'assets/gallery.svg',
    'assets/gallery.webm',
    'assets/gallery-poster.svg',
  ]);
  expect(content.at(-1)).toMatchObject({ type: 'storyWindow', attrs: { id: 'draft' } });
});

test('does not resolve a phrase against a window on another page', () => {
  const book = {
    ...example,
    pages: [
      { id: 'one', document: { type: 'doc', content: [paragraph] } },
      {
        id: 'two',
        document: { type: 'doc', content: [{ type: 'paragraph' }, definition] },
      },
    ],
  };

  expect(() => compileBookDocument(book)).toThrow('attrs.windowId: unknown story window "__proto__" on this page');
});

test('accepts split phrases and separate adjacent phrases that point to the same window', () => {
  const blocks = [
    phrase,
    { type: 'hardBreak', marks: [note] },
    { ...text(' formatted text'), marks: [{ type: 'bold' }, note] },
    { ...text('Another phrase'), marks: [action('another', '__proto__')] },
  ];

  expect(() => validate([{ ...paragraph, content: blocks }, definition])).not.toThrow();
});

test('rejects broken, duplicate and conflicting references with precise authoring paths', () => {
  expect(() => validate([paragraph]))
    .toThrow('pages[2].document.content[0].content[0].marks[0].attrs.windowId: unknown story window "__proto__"');
  expect(() => validate([
    paragraph,
    definition,
    definition,
  ]))
    .toThrow('pages[2].document.content[2].attrs.id: duplicate story window "__proto__"');
  expect(() => validate([
    paragraph,
    paragraph,
    definition,
  ]))
    .toThrow('pages[2].document.content[1].content[0].marks[0].attrs.id: interactive phrase "phrase"');

  const conflicting = { ...phrase, marks: [action('phrase', 'other')] };

  expect(() => validate([{ ...paragraph, content: [phrase, conflicting] }, definition]))
    .toThrow('pages[2].document.content[0].content[1].marks[0].attrs.windowId: conflicting targets');
  expect(() => validate([
    { ...paragraph, content: [
      phrase,
      text(' gap '),
      phrase,
    ] },
    definition,
  ]))
    .toThrow('content[2].marks[0].attrs.id: interactive phrase "phrase" must be contiguous');
});

test('rejects definitions in the narrative, in a slide, or without visible page blocks', () => {
  expect(() => validate([definition, paragraph])).toThrow('content[0]: story window definitions must follow');
  expect(() => validate([
    paragraph,
    definition,
    paragraph,
  ]))
    .toThrow('content[2]: visible page blocks cannot follow story window definitions');

  const carousel = {
    type: 'carousel',
    content: [{ type: 'carouselSlide', content: [definition] }],
  };

  expect(() => validate([carousel]))
    .toThrow('content[0].content[0].content[0]: storyWindow definitions are only allowed');
});

test('rejects empty windows, custom components, nested definitions and actions inside windows', () => {
  const list = {
    type: 'bulletList',
    content: [
      {
        type: 'listItem',
        content: [{ type: 'paragraph', content: [phrase] }],
      },
    ],
  };

  expect(() => validate([paragraph, { ...definition, content: [] }]))
    .toThrow('content[1].content: story window requires at least one block');
  expect(() => validate([paragraph, { ...definition, content: [definition] }]))
    .toThrow('content[1].content[0]: storyWindow definitions are only allowed');
  const component = { type: 'coreComponent', attrs: { name: 'Counter' } };
  const carousel = { type: 'carousel', content: [{ type: 'carouselSlide', content: [component] }] };

  expect(() => validate([paragraph, { ...definition, content: [component] }]))
    .toThrow('content[1].content[0]: coreComponent is not allowed inside a story window');
  expect(() => validate([paragraph, { ...definition, content: [carousel] }]))
    .toThrow('content[1].content[0].content[0].content[0]: coreComponent is not allowed inside a story window');
  expect(() => validate([paragraph, { ...definition, content: [list] }]))
    .toThrow('content[1].content[0].content[0].content[0].content[0].marks[0]: textAction is not allowed');
});

test('rejects empty labels, duplicate action marks, overlaps with links and unknown data', () => {
  const link = { type: 'link', attrs: { href: 'https://example.com' } };
  const withContent = (node: unknown) => [{ ...paragraph, content: [node] }, definition];

  expect(() => validate(withContent({ ...phrase, text: ' ' }))).toThrow('requires non-whitespace text');
  expect(() => validate(withContent({ ...phrase, marks: [note, note] }))).toThrow('duplicate mark "textAction"');
  expect(() => validate(withContent({ ...phrase, marks: [note, link] }))).toThrow('cannot overlap a link');

  const badType = { ...note, attrs: { ...note.attrs, type: 'doSomething' } };
  const badId = action(' phrase', '__proto__');

  expect(() => validate(withContent({ ...phrase, marks: [badType] }))).toThrow('attrs.type: expected the openWindow');
  expect(() => validate(withContent({ ...phrase, marks: [badId] }))).toThrow('attrs.id: expected a nonempty phrase ID');
});
