import {
  type PropsWithChildren,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

import type { BookPage } from '@active-book/book-builder/book';

import type { BookEffectsAccess } from '@components/EditorScreen/book/useBookPages';

import {
  usePageEffectsState,
  useFrameItemPreviews,
  useStylePreviews,
} from './hooks';

import {
  BackgroundStylePreviewUpdaterContext,
  BackgroundStylePreviewsContext,
  PageEffectsContext,
} from './contexts';

type StylesFlusher = (() => boolean) | null;

type PageEffectsProviderProps = PropsWithChildren & {
  pageId: string;
  ownerPageId: string;
  bookEffects: BookEffectsAccess;
  pages: readonly BookPage[];
  session: number;
  onStylesFlusher?: (flush: StylesFlusher) => void;
};

export const PageEffectsProvider = ({
  children,
  pageId,
  ownerPageId,
  bookEffects,
  pages,
  session,
  onStylesFlusher,
}: PageEffectsProviderProps) => {
  const [activeEffectId, setActiveEffectId] = useState<string | null>(null);

  const {
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    duplicateEffect,
    audioPreviewStatuses,
    setAudioPreviewStatus,
  } = usePageEffectsState({
    pageId,
    ownerPageId,
    bookEffects,
  });

  const {
    backgroundStylePreviews,
    frameStylePreviews,
    updateBackgroundStylePreview,
    updateFrameStylePreview,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
  } = useStylePreviews({
    getCurrentEffects,
    session,
    writeEffects,
  });

  const { frameItemPreviews, updateFrameItemPreview } = useFrameItemPreviews(pageId);

  useLayoutEffect(() => {
    onStylesFlusher?.(flushStylePreviews);

    return () => {
      return onStylesFlusher?.(null);
    };
  }, [flushStylePreviews, onStylesFlusher]);

  const value = useMemo(() => ({
    activeEffectId,
    setActiveEffectId,
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    duplicateEffect,
    pages,
    audioPreviewStatuses,
    setAudioPreviewStatus,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
    frameItemPreviews,
    frameStylePreviews,
    updateFrameItemPreview,
    updateFrameStylePreview,
  }), [
    activeEffectId,
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    duplicateEffect,
    pages,
    audioPreviewStatuses,
    setAudioPreviewStatus,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
    frameItemPreviews,
    frameStylePreviews,
    updateFrameItemPreview,
    updateFrameStylePreview,
  ]);

  return (
    <PageEffectsContext.Provider value={value}>
      <BackgroundStylePreviewUpdaterContext.Provider value={updateBackgroundStylePreview}>
        <BackgroundStylePreviewsContext.Provider value={backgroundStylePreviews}>
          {children}
        </BackgroundStylePreviewsContext.Provider>
      </BackgroundStylePreviewUpdaterContext.Provider>
    </PageEffectsContext.Provider>
  );
};
