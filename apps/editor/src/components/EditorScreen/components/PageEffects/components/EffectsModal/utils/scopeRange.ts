import { projectPageIds } from '@active-book/book-builder/authoredEffects';

export const formatScope = (order: readonly string[], pageIds: readonly string[]): string => {
  const ranges = projectPageIds(order, pageIds);

  const labels = ranges.map(({ from, to }) => {
    if (from === to) {
      return String(from);
    }

    return `${from}–${to}`;
  });

  return labels.join(', ');
};

export const parseScope = (value: string, order: readonly string[]): string[] | null => {
  if (!value.trim()) {
    return [];
  }

  const positions = new Set<number>();

  for (const part of value.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/);

    if (!match) {
      return null;
    }

    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);

    if (first < 1 || last < first || last > order.length) {
      return null;
    }

    for (let position = first; position <= last; position += 1) {
      positions.add(position);
    }
  }

  return order.filter((_, index) => positions.has(index + 1));
};

export const samePageSet = (current: readonly string[], next: readonly string[]): boolean => {
  if (current.length !== next.length) {
    return false;
  }

  const ids = new Set(current);

  return next.every((id) => ids.has(id));
};
