import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { Editor } from '@tiptap/core';

import type { AuthoredEffect, BookTextPreset } from '@active-book/types';

import {
  store,
  useDispatch,
  useSelector,
} from '@active-book/core/store';

import { mainActions, mainSelectors } from '@active-book/core/store/main';

import { useGoToPage } from '@active-book/core/hooks/control';

import { assertAudioActionTarget, assertSegmentEffectTarget } from '@active-book/book-builder/authoredEffects';
import type { BookAppearance, BookDocument } from '@active-book/book-builder/book';
import { readTextPresets } from '@active-book/book-builder/content';

import { setEffectReferenceValidators } from '@components/ContentValidation';

import { setEditorPresetStyles } from '../components/TextFormatting/utils/textStyleDecorations';

import type { PreparedPageChange } from './pageChanges';
import type { CatalogAccess } from './effectCatalog';

import { checkEffectCatalogChange, createEffectHistory } from './effectReferences';
import { createEmptyBook, replaceEditorDocument } from './documents';
import { usePageStructure } from './usePageStructure';

import {
  type TextPresetCatalog,
  hasPresetReference,
  indexPresetStyles,
} from './textPresets';

export type BookEffectsAccess = {
  effects: readonly AuthoredEffect[];
  read: () => readonly AuthoredEffect[];
  write: (effects: AuthoredEffect[]) => boolean;
};

type BookPagesOptions = {
  editor: Editor | null;
  flushStyles: () => boolean;
};

export const useBookPages = ({
  editor,
  flushStyles,
}: BookPagesOptions) => {
  const dispatch = useDispatch();

  const [book, setBook] = useState(createEmptyBook);
  const [revision, setRevision] = useState(0);
  const [session, setSession] = useState(0);
  const [catalogError, setCatalogError] = useState('');
  const [effectHistory] = useState(createEffectHistory);

  const bookRef = useRef(book);
  const sessionRef = useRef(0);
  const revisionRef = useRef(0);
  const activeIdRef = useRef<string | null>(null);
  const removedPresets = useRef(new Map<string, BookTextPreset>());

  const position = useSelector(mainSelectors.page);

  const { goToPage } = useGoToPage();

  const navigateRef = useRef(goToPage);
  navigateRef.current = goToPage;

  const publish = useCallback((next: BookDocument) => {
    bookRef.current = next;

    setBook(next);

    revisionRef.current += 1;

    setRevision(revisionRef.current);
  }, []);

  const captureCurrentPage = useCallback(() => {
    if (!editor || !activeIdRef.current) {
      return;
    }

    const document = editor.getJSON();
    const previous = bookRef.current;

    const active = previous.pages.find((pageCur) => {
      return pageCur.id === activeIdRef.current;
    });

    if (!active) {
      return;
    }

    const hasDocumentChanged = JSON.stringify(active.document) !== JSON.stringify(document);

    if (!hasDocumentChanged) {
      return;
    }

    effectHistory.capture(active.document, document);

    const pages = previous.pages.map((pageCur) => {
      if (pageCur.id === activeIdRef.current) {
        return {
          ...pageCur,
          document,
        };
      }

      return pageCur;
    });

    const removedPresetsValues = Array.from(removedPresets.current.values());

    const restored = removedPresetsValues.filter(({ id }) => {
      return hasPresetReference(document, id);
    });

    for (const { id } of restored) {
      removedPresets.current.delete(id);
    }

    // Page undo can revive a reference to a preset that was unused when it was removed.
    let textPresets = previous.textPresets;

    if (restored.length > 0) {
      textPresets = [...textPresets, ...restored];
    }

    publish({
      ...previous,
      pages,
      textPresets,
    });
  }, [
    editor,
    effectHistory,
    publish,
  ]);

  const getSnapshot = useCallback(() => {
    if (!flushStyles()) {
      throw new Error('Не удалось зафиксировать изменения стилей страницы');
    }

    captureCurrentPage();

    return bookRef.current;
  }, [flushStyles, captureCurrentPage]);

  const applyPageChange = (change: PreparedPageChange) => {
    const {
      book: next,
      selectPageId,
      removedPage,
    } = change;

    const state = store.getState();

    const currentPageId = mainSelectors.pageId(state);

    publish(next);

    if (removedPage && currentPageId === removedPage.id) {
      // The fallback already exists in Core's current order.
      navigateRef.current(removedPage.fallbackId);
    }

    const storyPages = next.pages.map(({ id }) => id);

    dispatch(mainActions.setStoryPages(storyPages));

    if (selectPageId) {
      navigateRef.current(selectPageId);
    }
  };

  const structure = usePageStructure({
    readBook: () => {
      const latest = getSnapshot();

      return {
        book: latest,
        revision: revisionRef.current,
        session: sessionRef.current,
      };
    },
    getSession: () => sessionRef.current,
    applyPageChange,
    publish,
  });

  const { cancelPageChange } = structure;

  const replaceBook = useCallback((next: BookDocument) => {
    if (!editor) {
      return;
    }

    flushStyles();

    replaceEditorDocument(editor, next.pages[0].document);

    sessionRef.current += 1;
    removedPresets.current.clear();
    effectHistory.clear();

    setCatalogError('');
    cancelPageChange();

    setSession(sessionRef.current);

    activeIdRef.current = next.pages[0].id;

    const pages = next.pages.map((pageCur, index) => {
      if (index === 0) {
        const document = editor.getJSON();

        return {
          ...pageCur,
          document,
        };
      }

      return pageCur;
    });

    publish({
      ...next,
      pages,
    });

    const storyPages = pages.map((cur) => cur.id);

    dispatch(mainActions.setStoryPages(storyPages));

    navigateRef.current(1);
  }, [
    editor,
    flushStyles,
    cancelPageChange,
    effectHistory,
    dispatch,
    publish,
  ]);

  const activePosition = Math.min(Math.max(position, 1), book.pages.length);
  const activePage = book.pages[activePosition - 1];

  const textPresetCatalog: TextPresetCatalog = {
    presets: book.textPresets,
    save: (preset) => {
      if (sessionRef.current !== session) {
        return false;
      }

      const current = bookRef.current;
      const presets = [...current.textPresets];

      const [validated] = readTextPresets([preset]);

      const currentIndex = current.textPresets.findIndex(({ id }) => {
        return id === preset.id;
      });

      if (currentIndex < 0) {
        presets.push(validated);
      } else {
        presets[currentIndex] = validated;
      }

      removedPresets.current.delete(preset.id);

      publish({ ...current, textPresets: presets });

      return true;
    },
    remove: (id) => {
      if (sessionRef.current !== session) {
        return 'unavailable';
      }

      captureCurrentPage();

      const current = bookRef.current;

      const preset = current.textPresets.find((presetCur) => {
        return presetCur.id === id;
      });

      if (!preset) {
        return 'unavailable';
      }

      const isInUse = current.pages.some(({ document }) => {
        return hasPresetReference(document, id);
      });

      if (isInUse) {
        return 'inUse';
      }

      removedPresets.current.set(id, preset);

      const presets = current.textPresets.filter((presetCur) => {
        return presetCur.id !== id;
      });

      publish({ ...current, textPresets: presets });

      return 'removed';
    },
  };

  useLayoutEffect(() => {
    if (!editor) {
      return;
    }

    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled && !editor.isDestroyed) {
        const styles = indexPresetStyles(book.textPresets);

        setEditorPresetStyles(editor, styles);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [editor, book.textPresets]);

  useLayoutEffect(() => {
    if (!editor) {
      return;
    }

    const getTarget = (effectId: string, path: string) => {
      const current = bookRef.current;
      const effect = current.effects.find(({ id }) => id === effectId);
      const pageId = activeIdRef.current ?? current.pages[0].id;

      return {
        effect,
        target: {
          effectId,
          pageId,
          path,
        },
      };
    };

    setEffectReferenceValidators(editor, {
      onAudioAction: ({ effectId }, path) => {
        const { effect, target } = getTarget(effectId, path);

        assertAudioActionTarget(effect, target);
      },
      onSegmentEffect: (effectId, path) => {
        const { effect, target } = getTarget(effectId, path);

        assertSegmentEffectTarget(effect, target);
      },
    });

    return () => {
      setEffectReferenceValidators(editor);
    };
  }, [editor]);

  const validateCatalogChange = useCallback((effects: readonly AuthoredEffect[]) => {
    const error = checkEffectCatalogChange({
      effects,
      pages: bookRef.current.pages,
      activePageId: activeIdRef.current,
      historyTargets: effectHistory.targets,
    });

    setCatalogError(error);

    return !error;
  }, [effectHistory]);

  const bookEffects = useMemo<BookEffectsAccess>(() => {
    return {
      effects: book.effects,

      read: () => {
        if (sessionRef.current !== session) {
          return [];
        }

        return bookRef.current.effects;
      },

      write: (effects) => {
        if (sessionRef.current !== session) {
          return false;
        }

        const current = bookRef.current;

        const hasEffectsChanged = JSON.stringify(effects) !== JSON.stringify(current.effects);

        if (hasEffectsChanged) {
          if (!validateCatalogChange(effects)) {
            return false;
          }

          publish({
            ...current,
            effects,
          });
        }

        return true;
      },
    };
  }, [
    book.effects,
    session,
    publish,
    validateCatalogChange,
  ]);

  const catalog: CatalogAccess = {
    effects: book.effects,
    effectFolders: book.effectFolders,
    error: catalogError,

    read: () => {
      if (sessionRef.current !== session) {
        return null;
      }

      const current = bookRef.current;

      return {
        revision: revisionRef.current,
        effects: current.effects,
        effectFolders: current.effectFolders,
        pageIds: current.pages.map(({ id }) => id),
      };
    },

    write: (next, expectedRevision) => {
      const isCurrentSession = sessionRef.current === session;
      const isCurrentRevision = revisionRef.current === expectedRevision;

      if (!isCurrentSession || !isCurrentRevision) {
        return false;
      }

      const current = bookRef.current;

      const hasEffectsChanged = next.effects !== current.effects;
      const hasFoldersChanged = next.effectFolders !== current.effectFolders;

      if (hasEffectsChanged && !validateCatalogChange(next.effects)) {
        return false;
      }

      if (hasEffectsChanged || hasFoldersChanged) {
        setCatalogError('');

        publish({
          ...current,
          effects: next.effects,
          effectFolders: next.effectFolders,
        });
      }

      return true;
    },
  };

  useLayoutEffect(() => {
    if (!editor) {
      return;
    }

    let cancelled = false;

    if (activeIdRef.current !== activePage.id) {
      const targetId = activePage.id;
      // TipTap's React node views may flush React synchronously. Run outside its commit phase.
      queueMicrotask(() => {
        if (cancelled || editor.isDestroyed) {
          return;
        }

        const target = bookRef.current.pages.find((pageCur) => {
          return pageCur.id === targetId;
        });

        if (!target || !flushStyles()) {
          return;
        }

        captureCurrentPage();

        removedPresets.current.clear();
        effectHistory.clear();
        setCatalogError('');
        activeIdRef.current = targetId;

        replaceEditorDocument(editor, target.document);
      });
    }

    const storyPages = book.pages.map((cur) => cur.id);

    dispatch(mainActions.setStoryPages(storyPages));

    if (position !== activePosition) {
      navigateRef.current(activePosition);
    }

    return () => {
      cancelled = true;
    };
  }, [
    editor,
    activePage.id,
    activePosition,
    effectHistory,
    position,
    book.pages.length,
    flushStyles,
    captureCurrentPage,
    dispatch,
  ]);

  useLayoutEffect(() => {
    if (!editor) {
      return;
    }

    editor.on('update', captureCurrentPage);

    return () => {
      editor.off('update', captureCurrentPage);
    };
  }, [editor, captureCurrentPage]);

  const selectPage = useCallback((id: string) => {
    const current = getSnapshot();

    const index = current.pages.findIndex((pageCur) => pageCur.id === id);

    if (index >= 0) {
      navigateRef.current(id);
    }
  }, [getSnapshot]);

  const getRevision = useCallback(() => {
    return revisionRef.current;
  }, []);

  const setAppearance = (appearance: BookAppearance) => {
    captureCurrentPage();
    publish({ ...bookRef.current, appearance });
  };

  return {
    book,
    session,
    revision,
    activePage,
    activePosition,
    bookEffects,
    catalog,
    getSnapshot,
    getRevision,
    replaceBook,
    selectPage,
    setAppearance,
    structure,
    textPresetCatalog,
  };
};
