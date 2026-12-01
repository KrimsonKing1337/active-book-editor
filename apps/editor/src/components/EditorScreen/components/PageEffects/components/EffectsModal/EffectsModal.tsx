import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { Rnd } from 'react-rnd';

import { usePageEffects } from '../../context';

import type { EffectsModalProps } from './@types';
import { getCategoryDefinition, missingEffectAsset } from './catalog';
import { assignEffectFolder } from './catalogOperations';
import type { CatalogView } from './catalogViews';
import { CatalogViewPanel } from './CatalogViewPanel';
import { getModalContent } from './content';
import { EffectScope } from './EffectScope';
import { FolderSelect } from './FolderSelect';
import { usePanelGeometry } from './hooks';

import { Header, PanelBody } from './components';
import { EffectsBrowser } from './components/EffectsBrowser';

import styles from './EffectsModal.module.scss';

const viewTitle = (view: CatalogView) => {
  switch (view.kind) {
    case 'createEffect':
      return getCategoryDefinition(view.category).label;
    case 'folderScope':
      return 'Назначить страницы папке';
    case 'folderRemoval':
      return 'Удалить папку';
    case 'folderName':
      if (view.folderId) {
        return 'Переименовать папку';
      }

      return 'Создать папку';
  }
};

export const EffectsModal = ({
  catalog,
  pageId,
  project,
  selectedEffect,
  isSavingStyles,
  styleSaveError,
  onClose,
  onBack,
  onAddEffect,
  onSelectEffect,
  onUpdateEffect,
  onDuplicateEffect,
  onDeleteEffect,
  onBeforeCollapse,
}: EffectsModalProps) => {
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [view, setView] = useState<CatalogView | null>(null);
  const [revealFolder, setRevealFolder] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const catalogScroll = useRef(0);

  const { pages } = usePageEffects();
  const pageIds = pages.map(({ id }) => id);
  const folder = catalog.effectFolders.find(({ id }) => id === view?.folderId);
  const effect = catalog.effects.find(({ id }) => id === selectedEffect?.id);

  let activeView = view;

  if (view?.folderId && !folder) {
    activeView = null;
  }

  const showCatalog = !effect && !activeView;
  const {
    isCollapsed,
    rndOptions,
    toggleCollapsed,
    handleDragStop,
    handleResizeStop,
  } = usePanelGeometry();

  useLayoutEffect(() => {
    if (bodyRef.current && !isCollapsed) {
      bodyRef.current.scrollTop = 0;

      if (showCatalog) {
        bodyRef.current.scrollTop = catalogScroll.current;
      }
    }
  }, [showCatalog, isCollapsed]);

  const handleBack = () => {
    if (effect) {
      onBack();
    } else {
      setView(null);
    }
  };

  const handleLoadingChange = useCallback((loading: boolean, message?: string) => {
    if (loading) {
      setLoadingMessage(message ?? 'Загружаем файл...');
    } else {
      setLoadingMessage(null);
    }
  }, []);

  const handleToggleCollapsed = () => {
    void onBeforeCollapse().then((saved) => {
      if (saved) {
        toggleCollapsed();
      }
    });
  };

  const moveToFolder = (folderId: string | undefined) => {
    const current = catalog.read();
    const latest = current?.effects.find(({ id }) => id === effect?.id);

    if (!current || !latest || latest.folderId === folderId) {
      return;
    }

    if (folderId && !current.effectFolders.some(({ id }) => id === folderId)) {
      return;
    }

    const moved = assignEffectFolder(latest, folderId);
    const effects = current.effects.map((item) => {
      if (item.id === latest.id) {
        return moved;
      }

      return item;
    });

    catalog.write({ effects, effectFolders: current.effectFolders }, current.revision);
  };

  const {
    title: settingsTitle,
    description: settingsDescription,
    notice,
    content,
  } = getModalContent({
    project,
    selectedEffect,
    onUpdateEffect,
    onDuplicateEffect,
    onDeleteEffect,
    onLoadingChange: handleLoadingChange,
  });

  let title = 'Каталог эффектов';
  let description = '';

  if (effect) {
    title = settingsTitle;
    description = settingsDescription;
  } else if (activeView) {
    title = viewTitle(activeView);
  }

  let activeLoadingMessage: string | null = null;

  if (isSavingStyles) {
    activeLoadingMessage = 'Подождите, пока изменения сохраняются...';
  } else if (!isCollapsed && effect) {
    activeLoadingMessage = loadingMessage;
  }

  let footer = '';

  if (effect) {
    footer = notice;
  }

  return createPortal(
    <Rnd
      className={styles.Dialog}
      dragHandleClassName={styles.Header}
      role="dialog"
      aria-label="Эффекты страницы"
      aria-modal={false}
      data-active-book-effects-ui
      bounds="window"
      {...rndOptions}
      onDragStop={handleDragStop}
      onResizeStop={handleResizeStop}
    >
      <Header
        title={title}
        description={description}
        isCollapsed={isCollapsed}
        showBackButton={!showCatalog && !isCollapsed}
        onBack={handleBack}
        onToggleCollapsed={handleToggleCollapsed}
        onClose={onClose}
      />

      <PanelBody
        hidden={isCollapsed}
        scrollRef={bodyRef}
        onScroll={(event) => {
          if (showCatalog && !isCollapsed) {
            catalogScroll.current = event.currentTarget.scrollTop;
          }
        }}
        isLoading={Boolean(activeLoadingMessage)}
        notice={footer}
        content={
          <>
            <div hidden={!showCatalog}>
              <EffectsBrowser
                effects={catalog.effects}
                folders={catalog.effectFolders}
                pageId={pageId}
                pageIds={pageIds}
                revealFolder={revealFolder}
                onSelectEffect={onSelectEffect}
                onOpenView={setView}
              />
            </div>

            {activeView && !effect && !isCollapsed && (
              <CatalogViewPanel
                key={`${activeView.kind}:${activeView.folderId ?? ''}`}
                view={activeView}
                folder={folder}
                catalog={catalog}
                pageIds={pageIds}
                onAddEffect={onAddEffect}
                onDone={() => setView(null)}
                onFolderSaved={(id, created) => {
                  if (created) {
                    setRevealFolder(id);
                  }

                  setView(null);
                }}
              />
            )}

            {effect && !isCollapsed && (
              <>
                <FolderSelect folders={catalog.effectFolders} folderId={effect.folderId} onChange={moveToFolder} />
                <EffectScope key={`scope:${effect.id}`} effect={effect} catalog={catalog} />

                <details>
                  <summary>Дополнительные настройки</summary>

                  <label>
                    UUID эффекта
                    <input readOnly={true} value={effect.id} />
                  </label>

                  <button type="button" onClick={() => void navigator.clipboard.writeText(effect.id)}>
                    Скопировать UUID
                  </button>
                </details>

                {missingEffectAsset(effect) && <p role="status">Ассет не выбран</p>}
                {content}
              </>
            )}
          </>
        }
      />

      {styleSaveError && (
        <p className={styles.SaveError} role="alert">{styleSaveError}</p>
      )}

      {activeLoadingMessage && (
        <div className={styles.LoadingOverlay} role="status" aria-live="polite">
          <span className={styles.LoadingSpinner} aria-hidden="true" />
          <span>{activeLoadingMessage}</span>
        </div>
      )}
    </Rnd>,
    document.body,
  );
};
