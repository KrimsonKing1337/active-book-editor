import {
  type ReactNode,
  type FocusEvent,
  type KeyboardEvent,
  type UIEvent,

  Fragment,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { Rnd } from 'react-rnd';

import { focusEditorPage, focusIfAvailable } from '@components/EditorScreen/utils/focus';

import { usePageEffects } from '../../context';

import { Button, TextInput } from '../EffectControls';

import type { CatalogView, EffectsModalProps } from './@types';

import {
  usePanelGeometry,
  useScopeInput,
  useSettingsActivation,
} from './hooks';

import {
  assignEffectFolder,
  formatScope,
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
  openerRef,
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  const collapseRef = useRef<HTMLButtonElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const focusWasInside = useRef(false);
  const justOpened = useRef(true);

  const pageIds = pages.map(({ id }) => id);
  const folder = catalog.effectFolders.find(({ id }) => id === view?.folderId);
  const effect = catalog.effects.find(({ id }) => id === selectedEffect?.id);

  let activeView = view;

  if (view?.folderId && !folder) {
    activeView = null;
  }

  const showCatalog = !effect && !activeView;
  const effectId = effect?.id;

  let assignedPages = '';

  if (effect) {
    assignedPages = formatScope(pageIds, effect.pageIds);
  }

  const scope = useScopeInput(pageIds, { initialValue: assignedPages, ownerId: effectId });

  useLayoutEffect(() => {
    const panel = windowRef.current;

    if (!panel) {
      return;
    }

    return () => {
      const active = document.activeElement;
      const hasPanelFocus = panel.contains(active);
      const lostPanelFocus = active === document.body && focusWasInside.current;

      if (!hasPanelFocus && !lostPanelFocus) {
        return;
      }

      queueMicrotask(() => {
        if (panel.isConnected || document.activeElement !== document.body) {
          return;
        }

        if (!focusIfAvailable(openerRef.current)) {
          focusEditorPage();
        }
      });
    };
  }, [openerRef]);

  useLayoutEffect(() => {
    const active = document.activeElement;

    const hasPanelFocus = windowRef.current?.contains(active);
    const lostPanelFocus = active === document.body && focusWasInside.current;

    if (justOpened.current || hasPanelFocus || lostPanelFocus) {
      focusIfAvailable(headingRef.current);
    }

    justOpened.current = false;
  }, [
    effectId,
    activeView,
    isIsolated,
  ]);

  const {
    bounds,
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
      const panel = windowRef.current;

      if (!saved || !panel?.isConnected) {
        return;
      }

      if (panel.contains(document.activeElement)) {
        focusIfAvailable(collapseRef.current);
      }

      toggleCollapsed();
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

  let assignmentControls: ReactNode = null;

  if (effect) {
    assignmentControls = <EffectScope effect={effect} catalog={catalog} scope={scope} />;
  }

  const {
    title: settingsTitle,
    description: settingsDescription,
    notice,
    content,
  } = getModalContent({
    project,
    selectedEffect,
    assignmentControls,
    onUpdateEffect: settings.update,
    onDuplicateEffect,
    onDeleteEffect,
    onLoadingChange: settings.reportLoading,
  });

  let title = 'Каталог эффектов';
  let description = '';

  if (effect) {
    title = effect.name.trim() || settingsTitle;
    description = settingsDescription;

    if (title !== settingsTitle) {
      description = `${settingsTitle} · ${settingsDescription}`;
    }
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
    let assetIsMissing = false;

    if (activeView) {
      catalogViewPanelKey = `${activeView.kind}:${activeView.folderId ?? ''}`;
    }

    if (effect) {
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
            {assetIsMissing && (
              <p role="status">
                Ассет не выбран
              </p>
            )}

            <Fragment key={previewScope}>
              {content}
            </Fragment>

            <details className={styles.SettingsSection}>
              <summary>
                Папка и UUID
              </summary>

              <FolderSelect
                folders={catalog.effectFolders}
                folderId={effect.folderId}
                onChange={moveToFolder}
              />

              <label>
                <span>
                  UUID эффекта
                </span>

                <TextInput readOnly={true} value={effect.id} />
              </label>

              <Button type="button" onClick={handleCopyUuid}>
                Скопировать UUID
              </Button>
            </details>
          </>
        )}
      </>
    );
  };

  const handleWindowFocus = () => {
    focusWasInside.current = true;
  };

  const handleWindowBlur = (e: FocusEvent<HTMLDivElement>) => {
    const nextTarget = e.relatedTarget;

    if (!nextTarget) {
      return;
    }

    if (!e.currentTarget.contains(nextTarget)) {
      focusWasInside.current = false;
    }
  };

  const handleWindowKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || e.defaultPrevented) {
      return;
    }

    if (e.currentTarget.querySelector(':popover-open')) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    if (isIsolated && !isCollapsed) {
      onReturnToPage();
    } else {
      onClose();
    }
  };

  return createPortal(
    <div
      ref={windowRef}
      className={styles.WorkArea}
      style={bounds}

      onFocusCapture={handleWindowFocus}
      onBlurCapture={handleWindowBlur}
      onKeyDown={handleWindowKey}
    >
      <Rnd
        style={{ display: 'flex' }}
        bounds="parent"
        className={styles.Dialog}
        dragHandleClassName={styles.Header}
        role="dialog"
        aria-label="Эффекты страницы"
        aria-modal={false}
        data-active-book-effects-ui
        {...rndOptions}

        onDragStop={handleDragStop}
        onResizeStop={handleResizeStop}
      >
        <Header
          headingRef={headingRef}
          collapseRef={collapseRef}
          title={title}
          description={description}
          isCollapsed={isCollapsed}
          isIsolated={isIsolated}
          canPreview={Boolean(effect)}
          showBackButton={!showCatalog && !isCollapsed}

          onOpenPreview={onOpenPreview}
          onReturnToPage={onReturnToPage}
          onBack={handleBack}
          onToggleCollapsed={handleToggleCollapsed}
          onClose={onClose}
        />

        <PanelBody
          hidden={isCollapsed}
          scrollRef={bodyRef}
          headingRef={headingRef}
          settingsActivation={settings.identity}
          loadingMessage={activeLoadingMessage}
          notice={footer}
          content={renderPanelBodyContent()}
          onScroll={handlePanelBodyScroll}
        />

        {styleSaveError && (
          <p className={styles.SaveError} role="alert">
            {styleSaveError}
          </p>
        )}
      </Rnd>
    </div>,
    document.body,
  );
};
