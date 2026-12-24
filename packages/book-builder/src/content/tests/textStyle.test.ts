import { expect, test } from 'vitest';

import { assertContentNode } from '../content';

const textWithStyle = (attrs: unknown) => ({
  type: 'text',
  text: 'Example',
  marks: [{ type: 'textStyle', attrs }],
});

test.each([
  [null, 'attrs'],
  [{}, 'attrs.presetId'],
  [{ presetId: null, overrides: {} }, 'attrs.overrides'],
  [{ presetId: 'ab.internal.mixed', overrides: {} }, 'attrs.presetId'],
  [{ presetId: 'ab.preset.future', overrides: {} }, 'attrs.presetId'],
  [{ presetId: null, overrides: { color: 'var(--accent)' } }, 'attrs.overrides.color'],
  [{ presetId: null, overrides: { color: '#123ABC\n' } }, 'attrs.overrides.color'],
  [{ presetId: null, overrides: { backgroundColor: 'url(example.png)' } }, 'attrs.overrides.backgroundColor'],
  [{ presetId: null, overrides: { fontSize: 0 } }, 'attrs.overrides.fontSize'],
  [{ presetId: null, overrides: { fontSize: 97 } }, 'attrs.overrides.fontSize'],
  [{ presetId: null, overrides: { fontSize: '24px' } }, 'attrs.overrides.fontSize'],
  [{ presetId: null, overrides: { fontSize: 12.5 } }, 'attrs.overrides.fontSize'],
  [{ presetId: null, overrides: { fontFamily: 'serif, fantasy' } }, 'attrs.overrides.fontFamily'],
  [{ presetId: null, overrides: { fontFamily: 'constructor' } }, 'attrs.overrides.fontFamily'],
  [{ presetId: null, overrides: { position: 'fixed' } }, 'attrs.overrides.position'],
])('rejects invalid text styles at the source path (%j)', (attrs, path) => {
  expect(() => assertContentNode(textWithStyle(attrs))).toThrow(`node.marks[0].${path}:`);
});

test('accepts each local property separately', () => {
  assertContentNode(textWithStyle({ presetId: null, overrides: { color: '#123ABC' } }));
  assertContentNode(textWithStyle({ presetId: null, overrides: { backgroundColor: '#FFFF99' } }));
  assertContentNode(textWithStyle({ presetId: null, overrides: { fontSize: 8 } }));
  assertContentNode(textWithStyle({ presetId: null, overrides: { fontFamily: 'monospace' } }));
});
