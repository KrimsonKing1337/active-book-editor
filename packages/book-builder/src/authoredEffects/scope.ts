import type { PageRange } from '@active-book/types';

/** Project validated page IDs onto the current reading order. Positions are 1-based and inclusive. */
export const projectPageIds = (
  orderedPageIds: readonly string[],
  pageIds: readonly string[],
): PageRange[] => {
  const assigned = new Set(pageIds);

  const ranges: PageRange[] = [];

  let last: PageRange | undefined;

  for (const [index, pageId] of orderedPageIds.entries()) {
    if (!assigned.has(pageId)) {
      continue;
    }

    const position = index + 1;

    if (last && last.to + 1 === position) {
      last.to = position;
    } else {
      last = { from: position, to: position };
      ranges.push(last);
    }
  }

  return ranges;
};
