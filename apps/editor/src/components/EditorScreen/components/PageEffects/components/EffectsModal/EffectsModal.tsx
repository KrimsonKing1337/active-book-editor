import {
  type UIEvent,
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { Rnd } from 'react-rnd';

import { usePageEffects } from '../../context';

import { Button } from '../EffectControls';

import type { CatalogView, EffectsModalProps } from './@types';

import { usePanelGeometry, useSettingsActivation } from './hooks';

import {
  assignEffectFolder,
  missingEffectAsset,
  viewTitle,
} from './utils';

import { getModalContent } from './utils/content';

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
  previewScope,
  isIsolated,

  onClose,
  onOpenPreview,
  onReturnToPage,
  onBack,
  onAddEffect,
  onSelectEffect,
  onUpdateEffect,
  onDuplicateEffect,
  onDeleteEffect,
  onBeforeCollapse,
}: EffectsModalProps) => {
  const { pages } = usePageEffects();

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

  const settings = useSettingsActivation({
    effectId: effect?.id,
    scope: previewScope,
    isCollapsed,
    onUpdate: onUpdateEffect,
  });

  const handleToggleCollapsed = () => {
    void onBeforeCollapse().then((saved) => {
      if (saved) {
        toggleCollapsed();
      }
    });
  };

  const moveToFolder = (folderId: string | undefined) => {
    const currentCatalog = catalog.read();

    if (!currentCatalog || !effect) {
      return;
    }

    const latest = currentCatalog.effects.find(({ id }) => {
      return id === effect.id;
    });

    if (!latest || latest.folderId === folderId) {
      return;
    }

    if (folderId) {
      const folderExists = currentCatalog.effectFolders.some(({ id }) => {
        return id === folderId;
      });

      if (!folderExists) {
        return;
      }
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
    onUpdateEffect: settings.update,
    onDuplicateEffect,
    onDeleteEffect,
    onLoadingChange: settings.reportLoading,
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
    activeLoadingMessage = settings.loadingMessage;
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

  const renderPanelBodyContent = () => {
    let catalogViewPanelKey = '';
    let effectScopeKey = '';
    let assetIsMissing = false;

    if (activeView) {
      catalogViewPanelKey = `${activeView.kind}:${activeView.folderId ?? ''}`;
    }

    if (effect) {
      effectScopeKey = `scope:${effect.id}`;
      assetIsMissing = missingEffectAsset(effect);
    }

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
            {!isIsolated && (
              <Button type="button" onClick={onOpenPreview}>
                Открыть стенд
              </Button>
            )}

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

            <Fragment key={previewScope}>
              {content}
            </Fragment>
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
        isIsolated={isIsolated}
        showBackButton={!showCatalog && !isCollapsed}

        onReturnToPage={onReturnToPage}
        onBack={handleBack}
        onToggleCollapsed={handleToggleCollapsed}
        onClose={onClose}
      />

      <PanelBody
        hidden={isCollapsed}
        scrollRef={bodyRef}
        onScroll={handlePanelBodyScroll}
        loadingMessage={activeLoadingMessage}
        notice={footer}
        content={renderPanelBodyContent()}
      />

      {styleSaveError && (
        <p className={styles.SaveError} role="alert">
          {styleSaveError}
        </p>
      )}
    </Rnd>,
    document.body,
  );
};
