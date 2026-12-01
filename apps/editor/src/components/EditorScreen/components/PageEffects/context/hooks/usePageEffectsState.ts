import {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { BookEffectsAccess } from '@components/EditorScreen/book/useBookPages';

import {
  type EffectEdit,
  draftToEffect,
  effectToDraft,
} from '../drafts';

import type { AudioPreviewStatus } from '../@types';
import { duplicateAuthoredEffect } from '../duplicateAuthoredEffect';

type AudioPreviewStatuses = Record<string, AudioPreviewStatus>;

type PageEffectsStateOptions = {
  pageId: string;
  ownerPageId: string;
  bookEffects: BookEffectsAccess;
};

type Statuses = {
  pageId: string;
  items: AudioPreviewStatuses;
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

  const allEffects = useMemo(() => {
    return stored.map(effectToDraft);
  }, [stored]);

  const effects = useMemo(() => {
    return allEffects.filter((effectCur) => {
      return effectCur.pageIds.includes(ownerPageId);
    });
  }, [allEffects, ownerPageId]);

  const currentPageRef = useRef(pageId);
  currentPageRef.current = pageId;

  const [statuses, setStatuses] = useState<Statuses>();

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

  const getCurrentEffects = useCallback(() => {
    return read().map(effectToDraft);
  }, [read]);

  const writeEffects = useCallback((edits: EffectEdit[]) => {
    if (currentPageRef.current !== pageId) {
      return false;
    }

    const previous = read();

    const previousEntries = previous.map((effectCur) => {
      return [effectCur.id, effectCur] as const;
    });

    const previousMap = new Map(previousEntries);

    const next = edits.map((editCur) => {
      const original = previousMap.get(editCur.id);
      const pageIds = editCur.pageIds ?? original?.pageIds ?? [ownerPageId];

      const effect = draftToEffect({ ...editCur, pageIds }, original);

      if (effect === original) {
        return effect;
      }

      if (original?.folderId) {
        return { ...effect, folderId: original.folderId };
      }

      return effect;
    });

    return write(next);
  }, [
    pageId,
    ownerPageId,
    read,
    write,
  ]);

  const duplicateEffect = useCallback((id: string) => {
    if (currentPageRef.current !== pageId) {
      return null;
    }

    const previous = read();

    const source = previous.find((effectCur) => {
      return effectCur.id === id;
    });

    if (!source) {
      return null;
    }

    const copy = duplicateAuthoredEffect(source);

    const saved = write([
      ...previous,
      copy,
    ]);

    if (!saved) {
      return null;
    }

    return copy.id;
  }, [
    pageId,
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
    duplicateEffect,
    audioPreviewStatuses,
    setAudioPreviewStatus,
  };
};
