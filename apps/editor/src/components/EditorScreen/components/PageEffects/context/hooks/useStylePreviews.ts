import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { markStylePreviewsCommitted, setHasPendingStyles } from '@project/pendingOperations';

import type { EditorEffectDraft } from '../../@types';

import type {
  BackgroundStylePreviewUpdater,
  BackgroundStylePreviews,
  FrameStylePreviewUpdate,
  FrameStylePreviews,
} from '../@types';

import {
  applyPendingStylePreviews,
  getBackgroundPreviewKey,
  getFrameStylePreviewKey,
} from '../utils';

type UseStylePreviewsParams = {
  getCurrentEffects: () => EditorEffectDraft[];
  session: number;
  writeEffects: (effects: EditorEffectDraft[]) => boolean;
};

export const useStylePreviews = ({
  getCurrentEffects,
  session,
  writeEffects,
}: UseStylePreviewsParams) => {
  const [backgroundStylePreviews, setBackgroundStylePreviews] = useState<BackgroundStylePreviews>({});
  const [frameStylePreviews, setFrameStylePreviews] = useState<FrameStylePreviews>({});

  const backgroundStylesRef = useRef<BackgroundStylePreviews>({});
  const frameStylesRef = useRef<FrameStylePreviews>({});
  const framePreviewRafRef = useRef<number | null>(null);
  const backgroundFrameRef = useRef<number | null>(null);
  const hasUnsavedStylesRef = useRef(false);
  const previewSessionRef = useRef(session);

  useEffect(() => {
    previewSessionRef.current = session;
    backgroundStylesRef.current = {};
    frameStylesRef.current = {};
    hasUnsavedStylesRef.current = false;

    setBackgroundStylePreviews({});
    setFrameStylePreviews({});
    setHasPendingStyles(false);
  }, [session]);

  const updateBackgroundStylePreview = useCallback<BackgroundStylePreviewUpdater>((update) => {
    if (previewSessionRef.current !== session) {
      return;
    }

    const key = getBackgroundPreviewKey(update);

    backgroundStylesRef.current = {
      ...backgroundStylesRef.current,
      [key]: update.style,
    };

    hasUnsavedStylesRef.current = true;

    setHasPendingStyles(true);

    if (backgroundFrameRef.current !== null) {
      cancelAnimationFrame(backgroundFrameRef.current);
    }

    backgroundFrameRef.current = requestAnimationFrame(() => {
      setBackgroundStylePreviews(backgroundStylesRef.current);

      backgroundFrameRef.current = null;
    });
  }, [session]);

  const updateFrameStylePreview = useCallback((update: FrameStylePreviewUpdate) => {
    if (previewSessionRef.current !== session) {
      return;
    }

    const key = getFrameStylePreviewKey(update);

    frameStylesRef.current = {
      ...frameStylesRef.current,
      [key]: update.style,
    };

    hasUnsavedStylesRef.current = true;

    setHasPendingStyles(true);

    if (framePreviewRafRef.current !== null) {
      cancelAnimationFrame(framePreviewRafRef.current);
    }

    framePreviewRafRef.current = requestAnimationFrame(() => {
      setFrameStylePreviews(frameStylesRef.current);

      framePreviewRafRef.current = null;
    });
  }, [session]);

  useEffect(() => {
    return () => {
      if (framePreviewRafRef.current !== null) {
        cancelAnimationFrame(framePreviewRafRef.current);
      }

      if (backgroundFrameRef.current !== null) {
        cancelAnimationFrame(backgroundFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      setHasPendingStyles(false);
    };
  }, []);

  const flushStylePreviews = useCallback((): boolean => {
    const pending = backgroundStylesRef.current;
    const pendingFrame = frameStylesRef.current;

    if (Object.keys(pending).length === 0 && Object.keys(pendingFrame).length === 0) {
      return true;
    }

    const effects = getCurrentEffects();

    const nextEffects = applyPendingStylePreviews({
      effects,
      backgroundPreviews: pending,
      framePreviews: pendingFrame,
    });

    try {
      if (!writeEffects(nextEffects)) {
        return false;
      }
    } catch (error) {
      console.error('[background] Failed to commit style changes', error);

      return false;
    }

    backgroundStylesRef.current = {};
    frameStylesRef.current = {};

    setBackgroundStylePreviews({});
    setFrameStylePreviews({});
    markStylePreviewsCommitted();

    if (backgroundFrameRef.current !== null) {
      cancelAnimationFrame(backgroundFrameRef.current);

      backgroundFrameRef.current = null;
    }

    if (framePreviewRafRef.current !== null) {
      cancelAnimationFrame(framePreviewRafRef.current);

      framePreviewRafRef.current = null;
    }

    return true;
  }, [getCurrentEffects, writeEffects]);

  const hasUnsavedStyleChanges = useCallback(() => {
    return hasUnsavedStylesRef.current;
  }, []);

  const markStylesSaved = useCallback(() => {
    if (previewSessionRef.current !== session) {
      return;
    }

    hasUnsavedStylesRef.current = false;

    setHasPendingStyles(false);
  }, [session]);

  let currentBackgroundStylePreviews: BackgroundStylePreviews = {};
  let currentFrameStylePreviews: FrameStylePreviews = {};

  if (previewSessionRef.current === session) {
    currentBackgroundStylePreviews = backgroundStylePreviews;
    currentFrameStylePreviews = frameStylePreviews;
  }

  return {
    backgroundStylePreviews: currentBackgroundStylePreviews,
    frameStylePreviews: currentFrameStylePreviews,
    updateBackgroundStylePreview,
    updateFrameStylePreview,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
  };
};
