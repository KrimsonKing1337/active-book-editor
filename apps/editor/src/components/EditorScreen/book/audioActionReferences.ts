import type { JSONContent } from '@tiptap/core';

import type { AuthoredEffect } from '@active-book/types';

import { isAudioActionTarget } from '@active-book/book-builder/authoredEffects';
import type { BookPage } from '@active-book/book-builder/book';

export const readAudioActionIds = (document: JSONContent): ReadonlySet<string> => {
  const ids = new Set<string>();

  const visit = (node: JSONContent) => {
    const marks = node.marks ?? [];

    for (const markCur of marks) {
      if (markCur.type === 'textAction' && markCur.attrs?.type === 'audio') {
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
