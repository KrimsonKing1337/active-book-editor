import type { ReactNode } from 'react';

import type { BookAppearance } from '@active-book/book-builder/book';

import { CommandPopover } from '../CommandPopover/CommandPopover';

import type { BuildState } from '../../@types';

import type {
  ProjectStatusProps,
  ProjectControlsProps,
  ViewControlsProps,
  InsertControlsProps,
  LibraryControlsProps,
} from './components';

import {
  BookAppearanceControls,
  ProjectStatus,
  ProjectControls,
  ViewControls,
  InsertControls,
  LibraryComponents,
} from './components';

import styles from './Header.module.scss';

type HeaderBuildProp = {
  state: BuildState;
  disabled: boolean;
  hasProject: boolean;
  onBuild: () => Promise<void>;
  onPreview: () => Promise<void>;
};

export type HeaderProps = {
  projectStatus: ProjectStatusProps;
  projectControls: ProjectControlsProps;
  appearance?: BookAppearance;
  onAppearanceChange: (appearance: BookAppearance) => void;
  viewControls: ViewControlsProps;
  insertControls: InsertControlsProps;
  libraryControls: LibraryControlsProps;
  mediaError?: string;
  textFormatting?: ReactNode;
  build: HeaderBuildProp;
};

export const Header = ({
  projectStatus,
  projectControls,
  appearance,
  onAppearanceChange,
  viewControls,
  insertControls,
  libraryControls,
  mediaError,
  textFormatting,
  build,
}: HeaderProps) => {
  const {
    state: buildState,
    disabled: buildIsDisabled,
    hasProject,
    onBuild,
    onPreview,
  } = build;

  const { disabled: libraryIsDisabled, onImport } = libraryControls;

  const isBuilding = buildState === 'building';
  let buttonBuildLabel = 'Собрать книгу';

  if (isBuilding) {
    buttonBuildLabel = 'Сборка...';
  }

  const buildButtonIsDisabled = buildIsDisabled || isBuilding;
  const previewButtonIsDisabled = buildButtonIsDisabled || !hasProject;

  let previewTitle = 'Собрать текущую книгу и открыть в новой вкладке';

  if (!hasProject) {
    previewTitle = 'Сначала сохраните проект для предпросмотра';
  }

  return (
    <header className={styles.Header}>
      <div className={styles.TopRow}>
        <ProjectStatus {...projectStatus} />

        <div className={styles.Build} role="group" aria-label="Выпуск книги">
          <button
            type="button"
            disabled={buildButtonIsDisabled}
            onClick={() => onBuild()}
          >
            {buttonBuildLabel}
          </button>

          <button
            type="button"
            className={styles.PreviewButton}
            disabled={previewButtonIsDisabled}
            title={previewTitle}
            aria-description={previewTitle}
            onClick={() => onPreview()}
          >
            Предпросмотр
          </button>
        </div>
      </div>

      <div className={styles.Tools}>
        <div className={styles.Group} role="group" aria-label="Проект">
          <ProjectControls {...projectControls} />

          <CommandPopover label="Оформление произведения" disabled={projectControls.disabled}>
            <BookAppearanceControls appearance={appearance} onChange={onAppearanceChange} />
          </CommandPopover>
        </div>

        <div className={styles.Group} role="group" aria-label="Инструменты редактирования">
          <CommandPopover label="Вид" keepOpenOnClick={true}>
            <ViewControls {...viewControls} />
          </CommandPopover>

          <CommandPopover label="Вставить">
            <InsertControls {...insertControls} />
            <LibraryComponents {...libraryControls} />
          </CommandPopover>

          {textFormatting}
        </div>

        <button type="button" disabled={libraryIsDisabled} onClick={() => onImport()}>
          Импортировать .tgz
        </button>

        {!hasProject && (
          <small className={styles.PreviewHint}>
            {previewTitle}
          </small>
        )}
      </div>

      {mediaError && (
        <p className={styles.MediaError} role="alert">
          {mediaError}
        </p>
      )}
    </header>
  );
};
