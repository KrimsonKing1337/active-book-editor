import { expect, test } from 'vitest';

import { formatScope, parseScope } from '../scopeRange';

const pages = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
];

test.each([
  ['2', ['b']],
  [' 6, 2–4, 3-5, 2 , 1 — 1 ', pages],
  [
    '4, 1, 5',
    [
      'a',
      'd',
      'e',
    ],
  ],
  [' ', []],
])('parses %s to stable IDs in book order', (expression, ids) => {
  expect(parseScope(expression, pages)).toEqual(ids);
});

test.each([
  '1,',
  '0',
  '-1',
  '+2',
  '2.5',
  '7',
  '3–2',
  '1-99999',
  '1,,3',
  '1;2',
  '1-',
])(
  'rejects invalid or incomplete expression %s',
  (expression) => expect(parseScope(expression, pages)).toBeNull(),
);

test('formats scopes using current positions without rewriting assignment IDs', () => {
  expect(formatScope(pages, [
    'f',
    'd',
    'a',
    'c',
  ])).toBe('1, 3–4, 6');
});
