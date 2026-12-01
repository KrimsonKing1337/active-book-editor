import {
  type UIEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { Rnd } from 'react-rnd';

import { type AuthoredEffect } from '@active-book/types';

import { usePageEffects } from '../../context';

import type { CatalogView, EffectsModalProps } from './@types';

import {
  assignEffectFolder,
  missingEffectAsset,
  viewTitle,
  getModalContent,
} from './utils';

import { usePanelGeometry } from './hooks';

import {
  CatalogViewPanel,
  EffectScope,
  EffectsBrowser,
  FolderSelect,
  Header,
  PanelBody,
} from './components';

import styles from './EffectsModal.module.scss';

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
  const { pages } = usePageEffects();

  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [view, setView] = useState<CatalogView | null>(null);
  const [revealFolder, setRevealFolder] = useState<string | null>(null);

  const bodyRef = useRef<HTMLDivElement>(null);
  const catalogScroll = useRef(0);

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
      const msg = message ?? 'Загружаем файл...';

      setLoadingMessage(msg);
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
    const currentCatalog = catalog.read();

    const latest = currentCatalog?.effects.find(({ id }) => {
      return id === effect?.id;
    });

    if (!currentCatalog || !latest || latest.folderId === folderId) {
      return;
    }

    const catalogIsTheSame = currentCatalog.effectFolders.some(({ id }) => {
      return id === folderId;
    });

    if (folderId && !catalogIsTheSame) {
      return;
    }

    const moved = assignEffectFolder(latest, folderId);

    const effects = currentCatalog.effects.map((effectCur) => {
      if (effectCur.id === latest.id) {
        return moved;
      }

      return effectCur;
    });

    const catalogData = {
      effects,
      effectFolders: currentCatalog.effectFolders,
    };

    catalog.write(catalogData, currentCatalog.revision);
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

  const handlePanelBodyScroll = (e: UIEvent<HTMLDivElement>) => {
    if (showCatalog && !isCollapsed) {
      catalogScroll.current = e.currentTarget.scrollTop;
    }
  };

  const assetIsMissing = missingEffectAsset(effect as AuthoredEffect);

  const PanelBodyContent = () => {
    const catalogViewPanelKey = activeView ? `${activeView.kind}:${activeView.folderId ?? ''}` : '';
    const effectScopeKey = effect ? `scope:${effect.id}` : '';

    const handleFolderSaved = (id: string, created: boolean) => {
      if (created) {
        setRevealFolder(id);
      }

      setView(null);
    };

    const handleCopyUuid = () => {
      if (!effect) {
        return;
      }

      void navigator.clipboard.writeText(effect.id);
    };

    return (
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
            key={catalogViewPanelKey}
            view={activeView}
            folder={folder}
            catalog={catalog}
            pageIds={pageIds}
            onAddEffect={onAddEffect}
            onDone={() => setView(null)}
            onFolderSaved={handleFolderSaved}
          />
        )}

        {effect && !isCollapsed && (
          <>
            <FolderSelect
              folders={catalog.effectFolders}
              folderId={effect.folderId}
              onChange={moveToFolder}
            />

            <EffectScope
              key={effectScopeKey}
              effect={effect}
              catalog={catalog}
            />

            <details>
              <summary>
                Дополнительные настройки
              </summary>

              <label>
                <span>
                  UUID эффекта
                </span>

                <input readOnly={true} value={effect.id} />
              </label>

              <button type="button" onClick={handleCopyUuid}>
                Скопировать UUID
              </button>
            </details>

            {assetIsMissing && (
              <p role="status">
                Ассет не выбран
              </p>
            )}

            {content}
          </>
        )}
      </>
    );
  };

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
        onScroll={handlePanelBodyScroll}
        isLoading={Boolean(activeLoadingMessage)}
        notice={footer}
        content={<PanelBodyContent />}
      />

      {styleSaveError && (
        <p className={styles.SaveError} role="alert">
          {styleSaveError}
        </p>
      )}

      {activeLoadingMessage && (
        <div className={styles.LoadingOverlay} role="status" aria-live="polite">
          <span className={styles.LoadingSpinner} aria-hidden="true" />

          <span>
            {activeLoadingMessage}
          </span>
        </div>
      )}
    </Rnd>,
    document.body,
  );
};
