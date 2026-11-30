import type { BookDocument, BookPage } from '@active-book/book-builder/book';

import { createEmptyDocument } from './documents';

import { type EffectScopeConsequence, getEffectScopeConsequences } from './effectScopeConsequences';

type PageAddition = {
  kind: 'append'
} | {
  kind: 'insert' | 'copy';
  pageId: string
};
type ExistingPageChange = {
  kind: 'delete';
  pageId: string
} | {
  kind: 'move';
  pageId: string;
  direction: -1 | 1
};

export type PageChangeRequest = PageAddition | ExistingPageChange;
export type PageChange = (PageAddition & {
  newPageId: string
}) | ExistingPageChange;

export type PageChangeSummary = {
  title: string;
  consequences: EffectScopeConsequence[];
  copyWithoutEffects: boolean;
};

export type PreparedPageChange = {
  book: BookDocument;
  summary: PageChangeSummary;
  selectPageId?: string;
  removedPage?: {
    id: string;
    fallbackId: string
  };
};

const prepareAddition = (book: BookDocument, operation: PageAddition & {
  newPageId: string
}) => {
  const { newPageId } = operation;
  const alreadyExists = book.pages.some(({ id }) => id === newPageId);

  if (alreadyExists) {
    return null;
  }

  let index = book.pages.length;
  let title = 'Добавить страницу в конец';
  let document: BookPage['document'] | undefined;
  let copyWithoutEffects = false;

  if (operation.kind !== 'append') {
    index = book.pages.findIndex(({ id }) => id === operation.pageId);

    if (index < 0) {
      return null;
    }

    if (operation.kind === 'insert') {
      title = `Вставить страницу перед страницей ${index + 1}`;
    } else {
      title = `Копировать страницу ${index + 1}`;
      document = structuredClone(book.pages[index].document);
      index += 1;
      copyWithoutEffects = book.effects.some(({ pageIds }) => pageIds.includes(operation.pageId));
    }
  }

  const pages = [...book.pages];

  pages.splice(index, 0, { id: newPageId, document: document ?? createEmptyDocument() });
  const next = { ...book, pages };

  return {
    book: next,
    summary: {
      title,
      consequences: getEffectScopeConsequences(book, next),
      copyWithoutEffects,
    },
    selectPageId: newPageId,
  };
};

export const preparePageChange = (book: BookDocument, operation: PageChange): PreparedPageChange | null => {
  if (operation.kind !== 'move' && operation.kind !== 'delete') {
    return prepareAddition(book, operation);
  }

  const { pageId } = operation;
  const index = book.pages.findIndex(({ id }) => id === pageId);

  if (index < 0) {
    return null;
  }

  if (operation.kind === 'move') {
    const target = index + operation.direction;

    if (target < 0 || target >= book.pages.length) {
      return null;
    }

    const pages = [...book.pages];

    [pages[index], pages[target]] = [pages[target], pages[index]];
    const next = { ...book, pages };

    return {
      book: next,
      summary: {
        title: `Переместить страницу ${index + 1} на позицию ${target + 1}`,
        consequences: getEffectScopeConsequences(book, next),
        copyWithoutEffects: false,
      },
    };
  }

  if (book.pages.length === 1) {
    return null;
  }

  const pages = book.pages.filter(({ id }) => id !== pageId);
  const effects = book.effects.map((effect) => {
    if (!effect.pageIds.includes(pageId)) {
      return effect;
    }

    return { ...effect, pageIds: effect.pageIds.filter((id) => id !== pageId) };
  });
  const next = {
    ...book,
    pages,
    effects,
  };
  const fallback = pages[Math.min(index, pages.length - 1)];

  return {
    book: next,
    summary: {
      title: `Удалить страницу ${index + 1}`,
      consequences: getEffectScopeConsequences(book, next),
      copyWithoutEffects: false,
    },
    removedPage: { id: pageId, fallbackId: fallback.id },
  };
};

export const extendEffectScopes = (book: BookDocument, options: {
  pageId: string;
  direction: -1 | 1
}): BookDocument => {
  const { pageId, direction } = options;
  const index = book.pages.findIndex(({ id }) => id === pageId);
  const neighbor = book.pages[index + direction];

  if (index < 0 || !neighbor) {
    return book;
  }

  let hasChanges = false;
  const effects = book.effects.map((effect) => {
    if (!effect.pageIds.includes(neighbor.id) || effect.pageIds.includes(pageId)) {
      return effect;
    }

    hasChanges = true;

    return { ...effect, pageIds: [...effect.pageIds, pageId] };
  });

  if (!hasChanges) {
    return book;
  }

  return { ...book, effects };
};
