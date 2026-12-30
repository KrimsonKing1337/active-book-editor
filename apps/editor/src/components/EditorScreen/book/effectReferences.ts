import type { JSONContent } from '@tiptap/core';

import type { AuthoredEffect } from '@active-book/types';

import { getSegmentEffectIssue, isAudioActionTarget } from '@active-book/book-builder/authoredEffects';
import type { BookPage } from '@active-book/book-builder/book';

type ContentMark = NonNullable<JSONContent['marks']>[number];

type AudioActionMark = ContentMark & {
  attrs: {
    effectId: string;
  };
};

const isAudioAction = (mark: ContentMark): mark is AudioActionMark => {
  return mark.type === 'textAction'
    && mark.attrs?.type === 'audio'
    && typeof mark.attrs.effectId === 'string';
};

export const copyDocumentWithoutEffectReferences = (document: JSONContent): JSONContent => {
  const copy = structuredClone(document);

  const visit = (node: JSONContent) => {
    if (node.type === 'segment' && node.attrs) {
      delete node.attrs.effectIds;
    }

    if (node.marks) {
      const marks = node.marks.filter((markCur) => {
        return !isAudioAction(markCur);
      });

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

export type EffectReferences = {
  audio: ReadonlySet<string>;
  segment: ReadonlySet<string>;
};

export const readEffectReferences = (document: JSONContent): EffectReferences => {
  const audio = new Set<string>();
  const segment = new Set<string>();

  const visit = (node: JSONContent) => {
    if (node.type === 'segment' && Array.isArray(node.attrs?.effectIds)) {
      for (const idCur of node.attrs.effectIds) {
        if (typeof idCur === 'string') {
          segment.add(idCur);
        }
      }
    }

    const marks = node.marks ?? [];

    for (const markCur of marks) {
      if (isAudioAction(markCur)) {
        audio.add(markCur.attrs.effectId);
      }
    }

    node.content?.forEach(visit);
  };

  visit(document);

  return { audio, segment };
};

export const createEffectHistory = () => {
  const audio = new Set<string>();
  const segment = new Set<string>();

  const capture = (previous: JSONContent, next: JSONContent) => {
    const before = readEffectReferences(previous);
    const after = readEffectReferences(next);

    for (const idCur of before.audio) {
      if (!after.audio.has(idCur)) {
        audio.add(idCur);
      }
    }

    for (const idCur of before.segment) {
      if (!after.segment.has(idCur)) {
        segment.add(idCur);
      }
    }
  };

  const clear = () => {
    audio.clear();
    segment.clear();
  };

  const targets = { audio, segment };

  return {
    targets,
    capture,
    clear,
  };
};

type EffectCatalogChange = {
  effects: readonly AuthoredEffect[];
  pages: readonly BookPage[];
  activePageId: string | null;
  historyTargets: EffectReferences;
};

export const checkEffectCatalogChange = ({
  effects,
  pages,
  activePageId,
  historyTargets,
}: EffectCatalogChange): string => {
  const byId = new Map(
    effects.map((cur) => [cur.id, cur]),
  );

  const unavailableAudio = (ids: ReadonlySet<string>, pageId: string) => {
    for (const idCur of ids) {
      const effect = byId.get(idCur);

      if (!effect || !isAudioActionTarget(effect, pageId)) {
        return true;
      }
    }

    return false;
  };

  const unavailableSegmentEffect = (ids: ReadonlySet<string>, pageId: string) => {
    for (const idCur of ids) {
      const effect = byId.get(idCur);
      const hasIssue = getSegmentEffectIssue(effect, pageId);

      if (hasIssue) {
        return true;
      }
    }

    return false;
  };

  for (const [index, page] of pages.entries()) {
    const references = readEffectReferences(page.document);
    const pageNumber = index + 1;

    if (unavailableAudio(references.audio, page.id)) {
      return `Аудиоэффект используется в тексте страницы ${pageNumber}. Сначала измените или удалите действие`;
    }

    if (unavailableSegmentEffect(references.segment, page.id)) {
      return `Эффект назначен сегменту страницы ${pageNumber}. Сначала снимите назначение в настройках сегмента`;
    }
  }

  if (activePageId) {
    const hasUnavailableAudio = unavailableAudio(historyTargets.audio, activePageId);
    const hasUnavailableSegmentEffect = unavailableSegmentEffect(historyTargets.segment, activePageId);

    const unavailableHistory = hasUnavailableAudio || hasUnavailableSegmentEffect;

    if (unavailableHistory) {
      return 'Эффект используется в истории редактирования. Перейдите на другую страницу или откройте книгу заново';
    }
  }

  return '';
};
