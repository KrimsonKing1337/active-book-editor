import type { JSONContent } from '@tiptap/core';

import type { AuthoredEffect } from '@active-book/types';

import { isAudioActionTarget } from '@active-book/book-builder/authoredEffects';
import type { BookPage } from '@active-book/book-builder/book';

type ContentMark = NonNullable<JSONContent['marks']>[number];

type AudioActionMark = ContentMark & {
  attrs: {
    effectId: string;
  };
};

const isAudioAction = (mark: ContentMark): mark is AudioActionMark => {
  return mark.type === 'textAction' && mark.attrs?.type === 'audio' && typeof mark.attrs.effectId === 'string';
};

export const copyDocumentWithoutAudioActions = (document: JSONContent): JSONContent => {
  const copy = structuredClone(document);

  const visit = (node: JSONContent) => {
    if (node.marks) {
      const marks = node.marks.filter((mark) => !isAudioAction(mark));

      if (marks.length !== node.marks.length) {
        if (marks.length) {
          node.marks = marks;
        } else {
          delete node.marks;
        }
      }
    }

    node.content?.forEach(visit);
  };

  visit(copy);

  return copy;
};

export const readAudioActionIds = (document: JSONContent): ReadonlySet<string> => {
  const ids = new Set<string>();

  const visit = (node: JSONContent) => {
    const marks = node.marks ?? [];

    for (const markCur of marks) {
      if (isAudioAction(markCur)) {
        ids.add(markCur.attrs.effectId);
      }
    }

    node.content?.forEach(visit);
  };

  visit(document);

  return ids;
};

type AudioActionCatalogChange = {
  effects: readonly AuthoredEffect[];
  pages: readonly BookPage[];
  activePageId: string | null;
  historyTargets: ReadonlySet<string>;
};

export const checkAudioActionCatalogChange = ({
  effects,
  pages,
  activePageId,
  historyTargets,
}: AudioActionCatalogChange): string => {
  const byId = new Map(
    effects.map((cur) => [cur.id, cur]),
  );

  const isAvailable = (id: string, pageId: string) => {
    const effect = byId.get(id);

    if (!effect) {
      return false;
    }

    return isAudioActionTarget(effect, pageId);
  };

  for (const [index, page] of pages.entries()) {
    const ids = readAudioActionIds(page.document);

    for (const idCur of ids) {
      if (!isAvailable(idCur, page.id)) {
        const pageNumber = index + 1;

        return `Аудиоэффект используется в тексте страницы ${pageNumber}. Сначала измените или удалите действие`;
      }
    }
  }

  if (activePageId) {
    for (const idCur of historyTargets) {
      if (!isAvailable(idCur, activePageId)) {
        return 'Эффект используется в истории редактирования. Перейдите на другую страницу или откройте книгу заново';
      }
    }
  }

  return '';
};
