import {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { BookEffectsAccess } from '../../../../book/useBookPages';

import {
  type EffectEdit,
  draftToEffect,
  effectToDraft,
} from '../drafts';
import type { AudioPreviewStatus } from '../@types';

type AudioPreviewStatuses = Record<string, AudioPreviewStatus>;

type PageEffectsStateOptions = {
  pageId: string;
  ownerPageId: string;
  bookEffects: BookEffectsAccess;
};

export const usePageEffectsState = ({
  pageId,
  ownerPageId,
  bookEffects,
}: PageEffectsStateOptions) => {
  const {
    effects: stored,
    read,
    write,
  } = bookEffects;
  const allEffects = useMemo(() => stored.map(effectToDraft), [stored]);
  const effects = useMemo(() => {
    return allEffects.filter((effect) => effect.pageIds.includes(ownerPageId));
  }, [allEffects, ownerPageId]);

  const currentPageRef = useRef(pageId);
  currentPageRef.current = pageId;

  const [statuses, setStatuses] = useState<{
    pageId: string;
    items: AudioPreviewStatuses
  }>();

  const setAudioPreviewStatus = useCallback((id: string, status: AudioPreviewStatus | null) => {
    if (currentPageRef.current !== pageId) {
      return;
    }

    setStatuses((previous) => {
      let items: AudioPreviewStatuses = {};

      if (previous?.pageId === pageId) {
        items = previous.items;
      }

      const existing = items[id];

      if (existing?.state === status?.state && existing?.error === status?.error) {
        return previous;
      }

      const next = { ...items };

      if (status) {
        next[id] = status;
      } else {
        delete next[id];
      }

      return { pageId, items: next };
    });
  }, [pageId]);

  const getCurrentEffects = useCallback(() => read().map(effectToDraft), [read]);

  const writeEffects = useCallback((edits: EffectEdit[]) => {
    if (currentPageRef.current !== pageId) {
      return false;
    }

    const previous = new Map(read().map((effect) => [effect.id, effect]));
    const next = edits.map((edit) => {
      const original = previous.get(edit.id);
      const pageIds = edit.pageIds ?? original?.pageIds ?? [ownerPageId];

      return draftToEffect({ ...edit, pageIds }, original);
    });

    return write(next);
  }, [
    pageId,
    ownerPageId,
    read,
    write,
  ]);

  let audioPreviewStatuses: AudioPreviewStatuses = {};

  if (statuses?.pageId === pageId) {
    audioPreviewStatuses = statuses.items;
  }

  return {
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    audioPreviewStatuses,
    setAudioPreviewStatus,
  };
};
