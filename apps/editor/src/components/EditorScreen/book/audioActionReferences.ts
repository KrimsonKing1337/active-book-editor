import type { JSONContent } from '@tiptap/core';

import type { AuthoredEffect } from '@active-book/types';

import { isAudioActionTarget } from '@active-book/book-builder/authoredEffects';
import type { BookPage } from '@active-book/book-builder/book';

export const readAudioActionIds = (document: JSONContent): ReadonlySet<string> => {
  const ids = new Set<string>();

  const visit = (node: JSONContent) => {
    for (const mark of node.marks ?? []) {
      if (mark.type === 'textAction' && mark.attrs?.type === 'audio') {
        ids.add(mark.attrs.effectId);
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
  const byId = new Map(effects.map((effect) => [effect.id, effect]));

  const isAvailable = (id: string, pageId: string) => {
    const effect = byId.get(id);

    return effect && isAudioActionTarget(effect, pageId);
  };

  for (const [index, page] of pages.entries()) {
    for (const id of readAudioActionIds(page.document)) {
      if (!isAvailable(id, page.id)) {
        const pageNumber = index + 1;

        return `Аудиоэффект используется в тексте страницы ${pageNumber}. Сначала измените или удалите действие`;
      }
    }
  }

  if (activePageId) {
    for (const id of historyTargets) {
      if (!isAvailable(id, activePageId)) {
        return 'Эффект используется в истории редактирования. Перейдите на другую страницу или откройте книгу заново';
      }
    }
  }

  return '';
};
