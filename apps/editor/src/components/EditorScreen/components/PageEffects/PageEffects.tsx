import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { BackgroundEffectKind, FrameEffectKind } from '@active-book/book-builder/effects';

import type { BookProject } from '@project/@types';

import type { AudioEffectDraft, EditorEffectDraft } from './@types';

import { usePageEffects } from './context';
import { EffectsModal } from './components';

import {
  createAudioEffect,
  createBackgroundEffect,
  createFlashlightEffect,
  createVibrationEffect,
  createFrameEffect,
} from './utils';

import styles from './PageEffects.module.scss';

export type PageEffectsProps = {
  project: BookProject | null;
  onSaveProject: () => Promise<BookProject | null>;
};

export const PageEffects = ({ project, onSaveProject }: PageEffectsProps) => {
  const {
    effects,
    allEffects,
    writeEffects,
    getCurrentEffects,
    flushStylePreviews,
    hasUnsavedStyleChanges,
    markStylesSaved,
    setActiveEffectId,
  } = usePageEffects();

  const [isOpen, setIsOpen] = useState(false);
  const [showAllEffects, setShowAllEffects] = useState(false);
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [isSavingStyles, setIsSavingStyles] = useState(false);
  const [styleSaveError, setStyleSaveError] = useState('');

  const savingStylesRef = useRef(false);
  const mountedRef = useRef(true);

  useLayoutEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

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
      if (saved && mountedRef.current) {
        action();
      }
    });
  };

  const selectedEffect = allEffects.find((effectCur) => {
    return effectCur.id === selectedEffectId;
  });

  useLayoutEffect(() => {
    let activeId = null;

    if (isOpen) {
      activeId = selectedEffectId;
    }

    setActiveEffectId(activeId);

    return () => {
      setActiveEffectId(null);
    };
  }, [
    isOpen,
    selectedEffectId,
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

  const addAudio = (type: AudioEffectDraft['options']['type'] = 'sfx') => {
    const effect = createAudioEffect(type);
    const currentEffects = getCurrentEffects();

    writeEffects([...currentEffects, effect]);

    setSelectedEffectId(effect.id);
  };

  const addVibration = () => {
    const effect = createVibrationEffect();
    const currentEffects = getCurrentEffects();

    writeEffects([...currentEffects, effect]);

    setSelectedEffectId(effect.id);
  };

  const addBackground = (kind: BackgroundEffectKind) => {
    const effect = createBackgroundEffect(kind);
    const currentEffects = getCurrentEffects();

    writeEffects([...currentEffects, effect]);

    setSelectedEffectId(effect.id);
  };

  const addFrame = (kind: FrameEffectKind) => {
    const effect = createFrameEffect(kind);
    const currentEffects = getCurrentEffects();

    writeEffects([...currentEffects, effect]);

    setSelectedEffectId(effect.id);
  };

  const addFlashlight = () => {
    const effect = createFlashlightEffect();
    const currentEffects = getCurrentEffects();

    writeEffects([...currentEffects, effect]);

    setSelectedEffectId(effect.id);
  };

  const updateEffect = (id: string, updated: EditorEffectDraft) => {
    if (!mountedRef.current || updated.id !== id) {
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

  const updateScope = (pageIds: string[]) => {
    if (!flushStylePreviews()) {
      return;
    }

    const current = getCurrentEffects();

    const next = current.map((effectCur) => {
      if (effectCur.id === selectedEffectId) {
        return {
          ...effectCur,
          pageIds,
        };
      }

      return effectCur;
    });

    writeEffects(next);
  };

  const duplicateEffect = () => {
    afterStylesSaved(() => {
      const currentEffects = getCurrentEffects();

      const source = currentEffects.find((effectCur) => {
        return effectCur.id === selectedEffectId;
      });

      if (!source) {
        return;
      }

      const id = crypto.randomUUID();
      const name = `${source.name} (копия)`;

      const duplicate = structuredClone({
        ...source,
        id,
        name,
      });

      if (duplicate.type === 'background') {
        if (duplicate.options.image) {
          duplicate.options.image.id = crypto.randomUUID();
        }

        if (duplicate.options.video) {
          duplicate.options.video.id = crypto.randomUUID();
        }
      }

      if (duplicate.type === 'frame') {
        if (duplicate.options.shadow) {
          duplicate.options.shadow.id = crypto.randomUUID();
        }

        if (duplicate.options.text) {
          duplicate.options.text.id = crypto.randomUUID();
        }
      }

      if (writeEffects([...currentEffects, duplicate])) {
        setSelectedEffectId(id);
      }
    });
  };

  const deleteEffect = () => {
    afterStylesSaved(() => {
      const currentEffects = getCurrentEffects();

      const selectedEffect = currentEffects.find((effectCur) => {
        return effectCur.id === selectedEffectId;
      });

      if (!selectedEffect) {
        return;
      }

      const shouldDelete = window.confirm(`Удалить эффект «${selectedEffect.name}»?`);

      if (!shouldDelete) {
        return;
      }

      const filteredEffects = currentEffects.filter((effectCur) => {
        return effectCur.id !== selectedEffect.id;
      });

      writeEffects(filteredEffects);

      setSelectedEffectId(null);
    });
  };

  let visibleEffects = effects;

  if (showAllEffects) {
    visibleEffects = allEffects;
  }

  const modalSelectedEffect = selectedEffect ?? null;

  return (
    <>
      <button
        className={styles.Trigger}
        type="button"
        title="Эффекты страницы"
        aria-label="Эффекты страницы"
        aria-haspopup="dialog"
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
          effects={visibleEffects}
          showAllEffects={showAllEffects}
          project={project}
          selectedEffect={modalSelectedEffect}
          isSavingStyles={isSavingStyles}
          styleSaveError={styleSaveError}

          onShowAllEffects={setShowAllEffects}
          onUpdateScope={updateScope}
          onClose={closeEffects}
          onBack={goBackToEffects}
          onAddAudio={addAudio}
          onAddVibration={addVibration}
          onAddFlashlight={addFlashlight}
          onAddBackground={addBackground}
          onAddFrame={addFrame}
          onSelectEffect={selectEffect}
          onUpdateEffect={updateEffect}
          onDuplicateEffect={duplicateEffect}
          onDeleteEffect={deleteEffect}
          onBeforeCollapse={persistStyles}
        />
      )}
    </>
  );
};
