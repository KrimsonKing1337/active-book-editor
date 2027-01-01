import {
  type KeyboardEvent,
  type ReactNode,
  Fragment,

  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  EditorContent,
  useEditor,
  useEditorState,
} from '@tiptap/react';

import classNames from 'classnames';

import { compileVisualEffects, missingVisualDefinitions } from '@active-book/book-builder/visualEffects';

import { isAudioActionTarget } from '@active-book/book-builder/authoredEffects';

import { ProjectAssetsProvider } from '@project/assets';
import { CustomComponentsContext, useBookLibraries } from '@project/libraries';

import type { BookProject, PendingLocalProject } from '@project/@types';

import { ContentError } from '@components/ContentError';
import { MediaInsert } from '@components/MediaInsert';

import { SegmentAuthoring } from '@components/SegmentNode/SegmentAuthoring';

import { WindowAuthoring } from '@components/StoryWindows/WindowAuthoring';
import { windowEditingKey } from '@components/StoryWindows/extensions';

import { readEffectReferences } from '../../book/effectReferences';

import { Pages, PageChangeDialog } from '../Pages';
import { PreviewSample, VisualBookPreview } from '../VisualBookPreview';

import { useBookPages } from '../../book/useBookPages';

import type { TextBlock } from '../../@types';

import { focusEditorPage, focusIfAvailable } from '../../utils/focus';

import type { ProjectOpenIssue } from '../../utils/projectOpenIssue';

import { ProjectOpenErrorNotice } from './ProjectOpenErrorNotice';

import {
  useAutosave,
  useBeforeUnload,
  useBookBuild,
  useProjectActions,
  useProjectRestore,
  useSaveShortcut,
} from '../../hooks';

import { Header } from '../Header';
import { TextFormatting } from '../TextFormatting';
import { PageEffects, PageEffectsProvider } from '../PageEffects';
import { AudioInstances } from '../PageEffects/components';
import { RestoreBanner } from '../RestoreBanner';
import { CustomComponentsWarningModal } from '../CustomComponentsWarningModal';

import {
  editorConfig,
  editorExtensions,
  createEmptyDocument,
  getBuildStateLabel,
  insertCustomComponent,
  insertTextBlock,
} from '../../utils';

import {
  useCanvasInteraction,
  useLibraryImport,
  useIsolatedPreview,
} from './hooks';

import {
  SHOW_STRUCTURE_STORAGE_KEY,
  SHOW_NARRATIVE_STORAGE_KEY,
  SHOW_BACKGROUNDS_STORAGE_KEY,
  SHOW_FRAME_EFFECTS_STORAGE_KEY,
} from '../../constants';

import styles from '../../EditorScreen.module.scss';

export const EditorWorkspace = () => {
  const [project, setProject] = useState<BookProject | null>(null);
  const [pendingRestore, setPendingRestore] = useState<PendingLocalProject | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [isProjectBusy, setIsProjectBusy] = useState(true);
  const [showSavedStatus, setShowSavedStatus] = useState(false);
  const [projectMessage, setProjectMessage] = useState('Проверяем последний открытый проект...');
  const [projectOpenIssue, setProjectOpenIssue] = useState<ProjectOpenIssue | null>(null);

  const openProjectButtonRef = useRef<HTMLButtonElement>(null);

  const [showStructure, setShowStructure] = useState(() => {
    return localStorage.getItem(SHOW_STRUCTURE_STORAGE_KEY) === 'true';
  });

  const [showNarrative, setShowNarrative] = useState(() => {
    return localStorage.getItem(SHOW_NARRATIVE_STORAGE_KEY) !== 'false';
  });

  const [showBackgrounds, setShowBackgrounds] = useState(() => {
    return localStorage.getItem(SHOW_BACKGROUNDS_STORAGE_KEY) !== 'false';
  });

  const [showFrameEffects, setShowFrameEffects] = useState(() => {
    return localStorage.getItem(SHOW_FRAME_EFFECTS_STORAGE_KEY) !== 'false';
  });

  const editor = useEditor({
    // ContentError displays rejected input; TipTap's default handler would throw.
    onContentError: () => {},
    content: createEmptyDocument(),
    editable: false,
    extensions: editorExtensions,
    editorProps: {
      attributes: {
        spellcheck: 'true',
        lang: 'ru',
        role: 'textbox',
        'aria-label': 'Текст страницы',
      },
    },
  });

  const currentWindowId = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current) {
        return null;
      }

      const windowEditing = windowEditingKey.getState(current.state);

      return windowEditing?.id ?? null;
    },
  });

  const editingWindowId = currentWindowId ?? null;

  useEffect(() => {
    localStorage.setItem(SHOW_NARRATIVE_STORAGE_KEY, String(showNarrative));
  }, [showNarrative]);

  useEffect(() => {
    localStorage.setItem(SHOW_BACKGROUNDS_STORAGE_KEY, String(showBackgrounds));
  }, [showBackgrounds]);

  useEffect(() => {
    localStorage.setItem(SHOW_FRAME_EFFECTS_STORAGE_KEY, String(showFrameEffects));
  }, [showFrameEffects]);

  const flushStylesRef = useRef<() => boolean>(() => true);

  const flushStyles = useCallback(() => {
    return flushStylesRef.current();
  }, []);

  const registerStylesFlusher = useCallback((flush: (() => boolean) | null) => {
    flushStylesRef.current = flush ?? (() => true);
  }, []);

  const {
    activePage,
    activePosition,
    book,
    getRevision,
    getSnapshot,
    bookEffects,
    catalog,
    replaceBook,
    revision,
    selectPage,
    session,
    setAppearance,
    structure,
    textPresetCatalog,
  } = useBookPages({
    editor,
    flushStyles,
  });

  const pageScope = `${session}:${activePage.id}`;

  const preview = useIsolatedPreview({ effects: book.effects, pageScope });

  const isIsolated = Boolean(preview.active);

  let previewScope = pageScope;

  if (preview.active) {
    previewScope = `${pageScope}:preview:${preview.active.number}`;
  }

  const returnToPage = () => {
    if (!flushStyles()) {
      setProjectMessage('Не удалось зафиксировать изменения стилей');

      return;
    }

    preview.close();
  };

  const previewConfig = {
    ...editorConfig,
    pages: book.pages.length,
  };

  const autosave = useAutosave({
    editor,
    bookRevision: revision,
    getBookSnapshot: getSnapshot,
    getBookRevision: getRevision,
    replaceBook,
    project,
    isDirty,
    isProjectBusy,
    setProject,
    setPendingRestore,
    setIsDirty,
    setShowSavedStatus,
    setProjectMessage,
  });

  const {
    clearAutosaveTimer,
    replaceDocument,
    saveCurrentProject,
    waitForSaves,
  } = autosave;

  useProjectRestore({
    editor,
    replaceDocument,
    setProject,
    setPendingRestore,
    setIsProjectBusy,
    setProjectMessage,
    setProjectOpenIssue,
  });

  const {
    handleNewProject,
    handleOpenProject,
    handleSaveProject,
    handleContinueLastProject,
    handleForgetLastProject,
  } = useProjectActions({
    editor,
    pendingRestore,
    isDirty,
    isProjectBusy,
    clearAutosaveTimer,
    replaceDocument,
    saveCurrentProject,
    waitForSaves,
    setProject,
    setPendingRestore,
    setIsProjectBusy,
    setProjectMessage,
    setProjectOpenIssue,
  });

  useBeforeUnload(isDirty);
  useSaveShortcut(handleSaveProject);

  const {
    librariesRevision,
    isImportWarningOpen,
    handleImportCustomComponents,
    handleConfirmCustomComponentsImport,
    closeImportWarning,
  } = useLibraryImport({
    isProjectBusy,
    saveCurrentProject,
    setIsProjectBusy,
    setProjectMessage,
  });

  const { isNodeSelectionActive, handleCanvasKeyDown } = useCanvasInteraction(editor);

  useEffect(() => {
    localStorage.setItem(SHOW_STRUCTURE_STORAGE_KEY, String(showStructure));
  }, [showStructure]);

  const libraries = useBookLibraries({
    project,
    session,
    revision: librariesRevision,
    onError: setProjectMessage,
  });

  const customComponentDefinitions = libraries.registry.definitions;

  useEffect(() => {
    if (libraries.isLoading) {
      return;
    }

    const compiledVisualEffects = compileVisualEffects(book);
    const missing = missingVisualDefinitions(compiledVisualEffects, libraries.definitions);

    if (missing.length) {
      setProjectMessage(`Не загружены определения эффектов: ${missing.join(', ')}`);
    }
  }, [
    book,
    libraries.definitions,
    libraries.isLoading,
  ]);

  const projectName = project?.name ?? 'Без названия';
  const buttonIsDisabled = !editor || isProjectBusy;
  const structureButtonIsDisabled = !editor || isIsolated;

  const headerBuild = useBookBuild({
    session,
    disabled: buttonIsDisabled,
    hasProject: Boolean(project),
    saveCurrentProject,
    setIsProjectBusy,
    setProjectMessage,
  });

  const buildStateLabel = getBuildStateLabel(headerBuild.state);

  const editorScreenClassNames = classNames({
    [styles.EditorScreen]: true,
    [styles.isStructureVisible]: showStructure && !isIsolated,
    [styles.isNarrativeHidden]: !showNarrative && !isIsolated,
    [styles.isNodeSelectionActive]: isNodeSelectionActive,
  });

  const toggleStructure = () => {
    setShowStructure((structureIsVisible) => !structureIsVisible);
  };

  const handleInsertCustomComponent = (packageName: string, name: string) => {
    insertCustomComponent(editor, { packageName, name });
  };

  const handleInsertTextBlock = (block: TextBlock) => {
    insertTextBlock(editor, block);
  };

  const handleCanvasKeyDownCapture = (e: KeyboardEvent<HTMLElement>) => {
    if (!isIsolated) {
      handleCanvasKeyDown(e);
    }
  };

  const pageEffects = (
    <PageEffects
      key={session}
      pageId={activePage.id}
      catalog={catalog}
      project={project}
      isIsolated={isIsolated}
      previewScope={previewScope}

      onSaveProject={saveCurrentProject}
      onOpenPreview={preview.open}
      onClosePreview={preview.close}
      onReturnToPage={returnToPage}
    />
  );

  const headerProjectStatus = {
    projectName,
    projectMessage,
    isDirty,
    showSavedStatus,
  };

  const handleOpenProjectFromHeader = async () => {
    const opener = openProjectButtonRef.current;

    const wasFocused = document.activeElement === opener;

    await handleOpenProject();

    if (wasFocused) {
      // The button was disabled during the directory picker. Wait for the React commit that enables it.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          focusIfAvailable(opener);
        }
      });
    }
  };

  const dismissProjectError = () => {
    setProjectOpenIssue(null);

    if (!focusIfAvailable(openProjectButtonRef.current)) {
      focusEditorPage();
    }
  };

  const headerProjectControls = {
    disabled: buttonIsDisabled,
    isProjectBusy,
    onNewProject: handleNewProject,
    openButtonRef: openProjectButtonRef,
    onOpenProject: handleOpenProjectFromHeader,
    onSaveProject: handleSaveProject,
  };

  const headerViewControls = {
    showStructure,
    showNarrative,
    showBackgrounds,
    showFrameEffects,
    structureButtonIsDisabled,
    previewActive: isIsolated,

    onToggleStructure: toggleStructure,
    onToggleNarrative: () => setShowNarrative((visible) => !visible),
    onToggleBackgrounds: () => setShowBackgrounds((visible) => !visible),
    onToggleFrameEffects: () => setShowFrameEffects((visible) => !visible),
  };

  const narrativeControlsDisabled = buttonIsDisabled || isIsolated;

  const headerInsertControls = {
    disabled: narrativeControlsDisabled,
    onInsertTextBlock: handleInsertTextBlock,
    onInsertCarousel: () => editor?.commands.insertCarousel(),
  };

  let textFormatting: ReactNode = null;

  if (editor) {
    const key = `${session}:${activePage.id}`;
    const disabled = narrativeControlsDisabled || !showNarrative;

    const segmentEffects = readEffectReferences(activePage.document).segment;

    const audioEffects = book.effects
      .filter((cur) => isAudioActionTarget(cur, activePage.id))
      .filter((cur) => !segmentEffects.has(cur.id));

    const segmentIsDisabled = disabled || editingWindowId !== null;

    textFormatting = (
      <Fragment key={key}>
        <TextFormatting editor={editor} disabled={disabled} catalog={textPresetCatalog} />
        <WindowAuthoring editor={editor} disabled={disabled} audioEffects={audioEffects} />

        <SegmentAuthoring
          editor={editor}
          pageId={activePage.id}
          effects={book.effects}
          disabled={segmentIsDisabled}
        />
      </Fragment>
    );
  }

  const insertDisabled = isIsolated || editingWindowId !== null;

  const headerLibraryControls = {
    definitions: customComponentDefinitions,
    disabled: buttonIsDisabled,
    insertDisabled,
    onImport: handleImportCustomComponents,
    onInsertComponent: handleInsertCustomComponent,
  };

  let previewEffectName = '';

  if (preview.active) {
    previewEffectName = preview.active.effect.name;
  }

  return (
    <ProjectAssetsProvider project={project}>
      <CustomComponentsContext value={libraries.registry}>
        <PageEffectsProvider
          pageId={previewScope}
          ownerPageId={activePage.id}
          bookEffects={bookEffects}
          pages={book.pages}
          session={session}
          onStylesFlusher={registerStylesFlusher}
        >
          <div className={editorScreenClassNames}>
            <MediaInsert
              editor={editor}
              project={project}
              scope={pageScope}
              windowId={editingWindowId}
              disabled={headerInsertControls.disabled}
            >
              {(mediaTools, mediaError) => {
                const insertControls = {
                  ...headerInsertControls,
                  mediaTools,
                };

                return (
                  <Header
                    projectStatus={headerProjectStatus}
                    projectControls={headerProjectControls}
                    appearance={book.appearance}
                    viewControls={headerViewControls}
                    insertControls={insertControls}
                    libraryControls={headerLibraryControls}
                    build={headerBuild}
                    mediaError={mediaError}
                    textFormatting={textFormatting}

                    onAppearanceChange={setAppearance}
                  />
                );
              }}
            </MediaInsert>

            <Pages
              pages={book.pages}
              activeId={activePage.id}
              disabled={buttonIsDisabled}
              notice={structure.notice}

              onSelect={selectPage}
              onChange={structure.requestPageChange}
              onExtendEffects={structure.extendPageEffects}
            />

            {projectOpenIssue && (
              <ProjectOpenErrorNotice issue={projectOpenIssue} onDismiss={dismissProjectError} />
            )}

            <ContentError key={`content-error:${session}`} editor={editor} />

            {structure.pending && (
              <PageChangeDialog
                key={structure.pending.revision}
                change={structure.pending}
                onCancel={structure.cancelPageChange}
                onConfirm={structure.confirmPageChange}
              />
            )}

            {isImportWarningOpen && (
              <CustomComponentsWarningModal
                onClose={closeImportWarning}
                onConfirm={handleConfirmCustomComponentsImport}
              />
            )}

            {pendingRestore && (
              <RestoreBanner
                pendingRestore={pendingRestore}
                isProjectBusy={isProjectBusy}
                onContinueLastProject={handleContinueLastProject}
                onForgetLastProject={handleForgetLastProject}
              />
            )}

            <div className={styles.BuildStatus} data-state={headerBuild.state}>
              {buildStateLabel}
            </div>

            <main
              ref={preview.canvasRef}
              className={styles.Canvas}
              onKeyDownCapture={handleCanvasKeyDownCapture}
            >
              {preview.active && (
                <section className={styles.PreviewBar} aria-label="Режим предпросмотра">
                  <strong>
                    Изолированный предпросмотр · {previewEffectName}
                  </strong>
                </section>
              )}

              <VisualBookPreview
                book={book}
                isolatedPreview={preview.active}
                pageId={activePage.id}
                session={session}
                definitions={libraries.definitions}
                showBackgrounds={showBackgrounds}
                showFrameEffects={showFrameEffects}
                config={previewConfig}
                editorTools={pageEffects}
              >
                <AudioInstances
                  key={previewScope}
                  isolatedEffectId={preview.active?.effect.id}
                  project={project}
                  page={activePosition}
                />

                {isIsolated && (
                  <PreviewSample />
                )}

                {!isIsolated && (
                  <div data-editor-page-id={activePage.id}>
                    <EditorContent editor={editor} />
                  </div>
                )}
              </VisualBookPreview>
            </main>
          </div>
        </PageEffectsProvider>
      </CustomComponentsContext>
    </ProjectAssetsProvider>
  );
};
