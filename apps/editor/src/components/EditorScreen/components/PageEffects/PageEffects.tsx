import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { BackgroundEffectKind, FrameEffectKind } from '@active-book/book-builder/effects';

import type { BookProject } from '@project/@types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import type { AudioEffectDraft, EditorEffectDraft } from './@types';

import { usePageEffects } from './context';
import { EffectsModal } from './components';
import type { OnAddEffectDefinition } from './components/EffectsModal/@types';
import { assignEffectFolder } from './components/EffectsModal/utils';
import { draftToEffect } from './context/drafts';

import {
  createAudioEffect,
  createBackgroundEffect,
  createFlashlightEffect,
  createVibrationEffect,
  createFrameEffect,
} from './utils';

import styles from './PageEffects.module.scss';

export type PageEffectsProps = {
  pageId: string;
  catalog: CatalogAccess;
  project: BookProject | null;
  previewScope: string;
  isIsolated: boolean;

  onSaveProject: () => Promise<BookProject | null>;
  onOpenPreview: (id: string) => void;
  onClosePreview: () => void;
  onReturnToPage: () => void;
};

type PageEffectsSelection = {
  pageId: string;
  id: string
};

export const PageEffects = ({
  pageId,
  catalog,
  project,
  previewScope,
  isIsolated,

  onSaveProject,
  onOpenPreview,
  onClosePreview,
  onReturnToPage,
}: PageEffectsProps) => {
  const {
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    duplicateEffect,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
    setActiveEffectId,
  } = usePageEffects();

  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [selection, setSelection] = useState<PageEffectsSelection | null>(null);
  const [isSavingStyles, setIsSavingStyles] = useState(false);
  const [styleSaveError, setStyleSaveError] = useState('');

  const pageVisit = useRef({ pageId });
  const savingStylesRef = useRef(false);
  const mountedRef = useRef(true);

  if (pageVisit.current.pageId !== pageId) {
    pageVisit.current = { pageId };
  }

  const visit = pageVisit.current;

  useLayoutEffect(() => {
    setSelection((previous) => {
      if (previous?.pageId === pageId) {
        return previous;
      }

      return null;
    });
  }, [pageId]);

  let selectedEffectId: string | null = null;

  if (selection?.pageId === pageId) {
    selectedEffectId = selection.id;
  }

  useLayoutEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setSelectedEffectId = (id: string | null) => {
    if (isIsolated && id !== selectedEffectId) {
      onClosePreview();
    }

    if (id) {
      setSelection({ pageId, id });
    } else {
      setSelection(null);
    }
  };

  const persistStyles = async (): Promise<boolean> => {
    if (savingStylesRef.current) {
      return false;
    }

    const hasUnsaved = hasUnsavedStyleChanges();

    if (!hasUnsaved) {
      return true;
    }

    savingStylesRef.current = true;

    setIsSavingStyles(true);
    setStyleSaveError('');

    try {
      if (!flushStylePreviews()) {
        throw new Error('Не удалось зафиксировать изменения CSS');
      }

      const savedProject = await onSaveProject();

      if (!mountedRef.current) {
        return false;
      }

      if (!savedProject) {
        throw new Error('Проект не был сохранён');
      }

      markStylesSaved();

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Не удалось сохранить изменения';

      setStyleSaveError(errorMessage);

      return false;
    } finally {
      savingStylesRef.current = false;

      setIsSavingStyles(false);
    }
  };

  const afterStylesSaved = (action: () => void) => {
    void persistStyles().then((saved) => {
      if (saved && mountedRef.current && pageVisit.current === visit) {
        action();
      }
    });
  };

  const selectedEffect = allEffects.find((effectCur) => {
    return effectCur.id === selectedEffectId;
  });

  useLayoutEffect(() => {
    let activeId: string | null = null;

    if (isOpen) {
      activeId = selectedEffect?.id ?? null;
    }

    setActiveEffectId(activeId);

    return () => {
      setActiveEffectId(null);
    };
  }, [
    isOpen,
    selectedEffect?.id,
    setActiveEffectId,
  ]);

  const openEffects = () => {
    setIsOpen(true);
  };

  const closeEffects = () => {
    afterStylesSaved(() => {
      setIsOpen(false);
      setSelectedEffectId(null);
    });
  };

  const goBackToEffects = () => {
    afterStylesSaved(() => setSelectedEffectId(null));
  };

  const selectEffect = (id: string) => {
    afterStylesSaved(() => setSelectedEffectId(id));
  };

  const addEffect = (definition: OnAddEffectDefinition) => {
    const current = catalog.read();

    if (!current) {
      return false;
    }

    if (!current.pageIds.includes(pageId)) {
      return false;
    }

    const {
      category,
      kind,
      folderId,
    } = definition;

    if (folderId) {
      const folderExists = current.effectFolders.some(({ id }) => {
        return id === folderId;
      });

      if (!folderExists) {
        return false;
      }
    }

    let draft: EditorEffectDraft;

    switch (category) {
      case 'audio':
        draft = createAudioEffect(kind as AudioEffectDraft['options']['type']);
        break;
      case 'background':
        draft = createBackgroundEffect(kind as BackgroundEffectKind);
        break;
      case 'frame':
        draft = createFrameEffect(kind as FrameEffectKind);
        break;
      case 'flashlight':
        draft = createFlashlightEffect();
        break;
      case 'vibration':
        draft = createVibrationEffect();
        break;
    }

    const effect = draftToEffect({ ...draft, pageIds: [pageId] });
    const assigned = assignEffectFolder(effect, folderId);

    const catalogData = {
      effects: [...current.effects, assigned],
      effectFolders: current.effectFolders,
    };

    const saved = catalog.write(catalogData, current.revision);

    if (saved) {
      setSelectedEffectId(effect.id);
    }

    return saved;
  };

  const updateEffect = (id: string, updated: EditorEffectDraft) => {
    if (!mountedRef.current || pageVisit.current !== visit || updated.id !== id) {
      return;
    }

    const currentEffects = getCurrentEffects();

    const next = currentEffects.map((effectCur) => {
      if (effectCur.id === id) {
        return {
          ...updated,
          pageIds: effectCur.pageIds,
        };
      }

      return effectCur;
    });

    writeEffects(next);
  };

  const handleDuplicateEffect = () => {
    afterStylesSaved(() => {
      if (!selectedEffectId) {
        return;
      }

      const copyId = duplicateEffect(selectedEffectId);

      if (copyId) {
        setSelectedEffectId(copyId);
      }
    });
  };

  const deleteEffect = () => {
    afterStylesSaved(() => {
      const current = catalog.read();

      const effect = current?.effects.find(({ id }) => {
        return id === selectedEffectId;
      });

      if (!current || !effect) {
        return;
      }

      const shouldDelete = window.confirm(`Удалить эффект «${effect.name}»?`);

      if (!shouldDelete) {
        return;
      }

      const effects = current.effects.filter(({ id }) => {
        return id !== effect.id;
      });

      const catalogData = {
        effects,
        effectFolders: current.effectFolders,
      };

      const saved = catalog.write(catalogData, current.revision);

      if (saved) {
        setSelectedEffectId(null);
      }
    });
  };

  const handleOpenPreview = () => {
    if (selectedEffect) {
      afterStylesSaved(() => onOpenPreview(selectedEffect.id));
    }
  };

  const modalSelectedEffect = selectedEffect ?? null;

  return (
    <>
      <button
        ref={triggerRef}
        className={styles.Trigger}
        type="button"
        title="Эффекты страницы"
        aria-label="Эффекты страницы"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        data-active-book-effects-ui
        onClick={openEffects}
      >
        <span className={styles.Icon} aria-hidden="true">
          ⚙
        </span>

        <span>
          Эффекты
        </span>

        <span className={styles.Count}>
          {effects.length}
        </span>
      </button>

      {isOpen && (
        <EffectsModal
          openerRef={triggerRef}
          catalog={catalog}
          pageId={pageId}
          project={project}
          selectedEffect={modalSelectedEffect}
          isSavingStyles={isSavingStyles}
          styleSaveError={styleSaveError}
          previewScope={previewScope}
          isIsolated={isIsolated}

          onClose={closeEffects}
          onBack={goBackToEffects}
          onAddEffect={addEffect}
          onSelectEffect={selectEffect}
          onUpdateEffect={updateEffect}
          onDuplicateEffect={handleDuplicateEffect}
          onDeleteEffect={deleteEffect}
          onBeforeCollapse={persistStyles}
          onOpenPreview={handleOpenPreview}
          onReturnToPage={onReturnToPage}
        />
      )}
    </>
  );
};
