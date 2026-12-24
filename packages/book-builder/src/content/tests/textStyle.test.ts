import { expect, test } from 'vitest';

import { assertContentNode } from '../content';

const textWithStyle = (attrs: unknown) => ({
  type: 'text',
  text: 'Example',
  marks: [{ type: 'textStyle', attrs }],
});

test.each([
  [null, 'attrs'],
  [{}, 'attrs.overrides'],
  [{ overrides: {} }, 'attrs.overrides'],
  [{ presetId: 'future', overrides: { color: '#122334' } }, 'attrs.presetId'],
  [{ overrides: { color: 'var(--accent)' } }, 'attrs.overrides.color'],
  [{ overrides: { color: '#123ABC\n' } }, 'attrs.overrides.color'],
  [{ overrides: { backgroundColor: 'url(example.png)' } }, 'attrs.overrides.backgroundColor'],
  [{ overrides: { fontSize: 0 } }, 'attrs.overrides.fontSize'],
  [{ overrides: { fontSize: 97 } }, 'attrs.overrides.fontSize'],
  [{ overrides: { fontSize: '24px' } }, 'attrs.overrides.fontSize'],
  [{ overrides: { fontSize: 12.5 } }, 'attrs.overrides.fontSize'],
  [{ overrides: { fontFamily: 'serif, fantasy' } }, 'attrs.overrides.fontFamily'],
  [{ overrides: { fontFamily: 'constructor' } }, 'attrs.overrides.fontFamily'],
  [{ overrides: { position: 'fixed' } }, 'attrs.overrides.position'],
])('rejects invalid text styles at the source path (%j)', (attrs, path) => {
  expect(() => assertContentNode(textWithStyle(attrs))).toThrow(`node.marks[0].${path}:`);
});

test('accepts each local property separately', () => {
  assertContentNode(textWithStyle({ overrides: { color: '#123ABC' } }));
  assertContentNode(textWithStyle({ overrides: { backgroundColor: '#FFFF99' } }));
  assertContentNode(textWithStyle({ overrides: { fontSize: 8 } }));
  assertContentNode(textWithStyle({ overrides: { fontFamily: 'monospace' } }));
});
