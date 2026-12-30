import { expect, test } from 'vitest';

import type { AuthoredEffect } from '@active-book/types';

import type { BookPage } from '@active-book/book-builder/book';

import {
  checkEffectCatalogChange,
  copyDocumentWithoutEffectReferences,
  createEffectHistory,
  readEffectReferences,
} from '../effectReferences';

const effect: AuthoredEffect = {
  id: '36a27cbc-fdc7-4a2e-bdac-392ca5ced1d2',
  kind: 'audio',
  name: 'Лес',
  pageIds: ['forest'],
  options: { src: 'assets/forest.wav', autoPlay: 'never' },
};

const withSegment: BookPage['document'] = {
  type: 'doc',
  content: [
    {
      type: 'segment',
      attrs: {
        id: 'forest-section',
        label: 'Лес',
        isInitial: true,
        effectIds: [effect.id],
      },
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Текст сегмента' }] }],
    },
  ],
};

const forest: BookPage = {
  id: 'forest',
  document: withSegment,
};

test('protects segment references from effect removal, scope changes and autoplay', () => {
  const view = {
    pages: [forest],
    activePageId: 'forest',
    historyTargets: createEffectHistory().targets,
  };

  const invalidCatalogs: AuthoredEffect[][] = [
    [],
    [{ ...effect, pageIds: ['river'] }],
    [{ ...effect, options: { ...effect.options, autoPlay: 'onPageEnter' } }],
    [{ ...effect, options: { ...effect.options, src: '' } }],
  ];

  for (const effects of invalidCatalogs) {
    expect(checkEffectCatalogChange({ ...view, effects })).toContain('Эффект назначен сегменту страницы 1');
  }

  expect(checkEffectCatalogChange({ ...view, effects: [{ ...effect, name: 'Тихий лес' }] })).toBe('');
});

test('protects a removed assignment until the page-local undo history is discarded', () => {
  const history = createEffectHistory();
  const document = copyDocumentWithoutEffectReferences(withSegment);
  const pages = [{ ...forest, document }];
  const change = {
    effects: [],
    pages,
    activePageId: forest.id,
    historyTargets: history.targets,
  };

  history.capture(withSegment, document);
  expect(readEffectReferences(document).segment.size).toBe(0);
  expect(readEffectReferences(withSegment).segment.has(effect.id)).toBe(true);
  expect(document.content?.[0]?.attrs).toEqual({
    id: 'forest-section',
    label: 'Лес',
    isInitial: true,
  });
  expect(document.content?.[0]?.content).toEqual(withSegment.content?.[0]?.content);
  expect(checkEffectCatalogChange(change)).toContain('Эффект используется в истории редактирования');

  history.clear();
  expect(checkEffectCatalogChange(change)).toBe('');
});
