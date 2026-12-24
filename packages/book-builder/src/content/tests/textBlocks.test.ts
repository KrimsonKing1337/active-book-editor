import { expect, test } from 'vitest';

import { compilePageDocument } from '../../bookPreparation';

const paragraph = {
  type: 'paragraph',
  attrs: { textAlign: 'justify' },
  content: [
    {
      type: 'text',
      text: 'A formatted item',
      marks: [
        { type: 'link', attrs: { href: 'https://example.com' } },
        { type: 'bold' },
        { type: 'textStyle', attrs: { presetId: null, overrides: { color: '#334455' } } },
      ],
    },
  ],
};

const item = { type: 'listItem', content: [paragraph] };
const bulletList = { type: 'bulletList', content: [item] };
const slide = (content: unknown[]) => ({ type: 'carousel', content: [{ type: 'carouselSlide', content }] });

test('preserves nesting, numbering, alignment and inline marks across a slide build', () => {
  const nested = {
    type: 'orderedList',
    attrs: { start: 4, type: 'a' },
    content: [{ type: 'listItem', content: [paragraph, bulletList] }],
  };
  const document = { type: 'doc', content: [slide([nested])] };

  expect(compilePageDocument(document)).toEqual(document);
});

test.each([
  [item, 'content[0]: node "listItem" is not allowed in block'],
  [{ type: 'orderedList', content: [] }, 'content[0].content: node "orderedList" requires nonempty content'],
  [{ type: 'bulletList', content: [paragraph] }, 'content[0].content[0]: node "paragraph" is not allowed in listItem'],
  [{ ...paragraph, attrs: { textAlign: 'inherit' } }, 'content[0].attrs.textAlign'],
  [
    {
      type: 'orderedList',
      attrs: { start: 1.5 },
      content: [item],
    },
    'content[0].attrs.start',
  ],
  [
    {
      type: 'orderedList',
      attrs: { type: 'square' },
      content: [item],
    },
    'content[0].attrs.type',
  ],
])('rejects invalid text block data at the source path', (block, message) => {
  expect(() => compilePageDocument({ type: 'doc', content: [block] }, 'page'))
    .toThrow(`page.${message}`);
});

test.each([
  'carousel',
  'carouselSlide',
  'segment',
  'image',
  'video',
  'coreComponent',
  'listItem',
])('rejects %s inside a list item', (type) => {
  const list = { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph, { type }] }] };
  let diagnostic = `node "${type}"`;

  if (type === 'segment') {
    diagnostic = `unknown ${diagnostic}`;
  }

  expect(() => compilePageDocument({ type: 'doc', content: [list] }, 'page'))
    .toThrow(`page.content[0].content[0].content[1]: ${diagnostic}`);
});

test('requires a leading paragraph in each item', () => {
  const list = { type: 'bulletList', content: [{ type: 'listItem', content: [bulletList] }] };

  expect(() => compilePageDocument({ type: 'doc', content: [list] }, 'page'))
    .toThrow('page.content[0].content[0].content[0]: node "bulletList" is not allowed in listParagraph');
});
