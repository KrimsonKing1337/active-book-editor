import type { BookDocument, BookPage } from '@active-book/book-builder/book';

import { copyDocumentWithoutEffectReferences } from './effectReferences';
import { createEmptyDocument } from './documents';

import { type EffectScopeConsequence, getEffectScopeConsequences } from './effectScopeConsequences';

export const copyWithoutEffectsNotice = 'Копия не наследует назначенные исходной странице эффекты,'
  + ' аудиодействия и назначения эффектов сегментам';

type PageAddition = {
  kind: 'append';
} | {
  kind: 'insert' | 'copy';
  pageId: string;
};

type ExistingPageChange = {
  kind: 'delete';
  pageId: string;
} | {
  kind: 'move';
  pageId: string;
  direction: -1 | 1;
};

export type PageChangeRequest = PageAddition | ExistingPageChange;

export type PageChangeAddition = PageAddition & {
  newPageId: string;
};

export type PageChange = ExistingPageChange | PageChangeAddition;

export type PageChangeSummary = {
  title: string;
  consequences: EffectScopeConsequence[];
  copyWithoutEffects: boolean;
};

export type PreparedPageChangeRemovedPage = {
  id: string;
  fallbackId: string;
};

export type PreparedPageChange = {
  book: BookDocument;
  summary: PageChangeSummary;
  selectPageId?: string;
  removedPage?: PreparedPageChangeRemovedPage;
};

const prepareAddition = (
  book: BookDocument,
  operation: PageChangeAddition,
): PreparedPageChange | null => {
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
      const sourcePage = book.pages[index];

      title = `Копировать страницу ${index + 1}`;
      document = copyDocumentWithoutEffectReferences(sourcePage.document);

      index += 1;

      copyWithoutEffects = book.effects.some(({ pageIds }) => {
        return pageIds.includes(operation.pageId);
      });
    }
  }

  const pages = [...book.pages];

  const newDocument = document ?? createEmptyDocument();

  pages.splice(index, 0, { id: newPageId, document: newDocument });

  const next = {
    ...book,
    pages,
  };

  const consequences = getEffectScopeConsequences(book, next);

  return {
    book: next,
    summary: {
      title,
      consequences,
      copyWithoutEffects,
    },
    selectPageId: newPageId,
  };
};

export const preparePageChange = (
  book: BookDocument,
  operation: PageChange,
): PreparedPageChange | null => {
  const isAddition = operation.kind !== 'move' && operation.kind !== 'delete';

  if (isAddition) {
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

    const title = `Переместить страницу ${index + 1} на позицию ${target + 1}`;
    const consequences = getEffectScopeConsequences(book, next);

    return {
      book: next,
      summary: {
        title,
        consequences,
        copyWithoutEffects: false,
      },
    };
  }

  if (book.pages.length === 1) {
    return null;
  }

  const pages = book.pages.filter(({ id }) => id !== pageId);

  const effects = book.effects.map((effectCur) => {
    if (!effectCur.pageIds.includes(pageId)) {
      return effectCur;
    }

    const pageIds = effectCur.pageIds.filter((id) => id !== pageId);

    return {
      ...effectCur,
      pageIds,
    };
  });

  const next = {
    ...book,
    pages,
    effects,
  };

  const fallbackIndex = Math.min(index, pages.length - 1);
  const fallback = pages[fallbackIndex];

  const title = `Удалить страницу ${index + 1}`;
  const consequences = getEffectScopeConsequences(book, next);

  return {
    book: next,
    summary: {
      title,
      consequences,
      copyWithoutEffects: false,
    },
    removedPage: {
      id: pageId,
      fallbackId: fallback.id,
    },
  };
};

export type ExtendEffectScopesOptions = {
  pageId: string;
  direction: -1 | 1;
};

export const extendEffectScopes = (
  book: BookDocument,
  options: ExtendEffectScopesOptions,
): BookDocument => {
  const { pageId, direction } = options;

  const index = book.pages.findIndex(({ id }) => id === pageId);
  if (index < 0) {
    return book;
  }

  const neighbor = book.pages[index + direction];

  if (!neighbor) {
    return book;
  }

  let hasChanges = false;

  const effects = book.effects.map((effectCur) => {
    const isAssignedToNeighbor = effectCur.pageIds.includes(neighbor.id);
    const isAssignedToCurrent = effectCur.pageIds.includes(pageId);

    if (!isAssignedToNeighbor || isAssignedToCurrent) {
      return effectCur;
    }

    hasChanges = true;

    const pageIds = [
      ...effectCur.pageIds,
      pageId,
    ];

    return {
      ...effectCur,
      pageIds,
    };
  });

  if (!hasChanges) {
    return book;
  }

  return {
    ...book,
    effects,
  };
};
