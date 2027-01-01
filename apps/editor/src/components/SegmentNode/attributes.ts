import type { BookSegmentAttributes } from '@active-book/types';

import { assertSegmentAttributes } from '@active-book/book-builder/content/segments';

export const readSegmentHtmlAttributes = (element: Element): BookSegmentAttributes => {
  const ids = element.getAttribute('data-segment-effects');
  const initial = element.getAttribute('data-segment-initial');
  const showLabelValue = element.getAttribute('data-segment-show-label');

  if (initial !== null && initial !== 'true' && initial !== 'false') {
    throw new Error('Не удалось прочитать начальный выбор сегмента');
  }

  if (showLabelValue !== null && showLabelValue !== 'true' && showLabelValue !== 'false') {
    throw new Error('Не удалось прочитать настройку показа названия сегмента');
  }

  const id = element.getAttribute('data-segment-id');
  const label = element.getAttribute('data-segment-label');

  const showLabel = showLabelValue === 'true';
  const isInitial = initial === 'true';
  const effectIds = ids === null ? [] : JSON.parse(ids);

  const attrs = {
    id,
    label,
    showLabel,
    isInitial,
    effectIds,
  };

  assertSegmentAttributes(attrs, 'segment.attrs');

  return attrs;
};
