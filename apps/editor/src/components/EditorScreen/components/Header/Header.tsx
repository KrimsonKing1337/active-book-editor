import type { BuildState } from '../../@types';

import type {
  ProjectStatusProps,
  ProjectControlsProps,
  ViewControlsProps,
  InsertControlsProps,
  LibraryControlsProps,
} from './components';

import {
  ProjectStatus,
  ProjectControls,
  ViewControls,
  InsertControls,
  LibraryControls,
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
  viewControls: ViewControlsProps;
  insertControls: InsertControlsProps;
  libraryControls: LibraryControlsProps;
  build: HeaderBuildProp;
};

export const Header = ({
  projectStatus,
  projectControls,
  viewControls,
  insertControls,
  libraryControls,
  build,
}: HeaderProps) => {
  const {
    state: buildState,
    disabled: buildIsDisabled,
    hasProject,
    onBuild,
    onPreview,
  } = build;

  let buttonBuildLabel = 'Собрать книгу';

  if (buildState === 'building') {
    buttonBuildLabel = 'Сборка...';
  }

  const buildButtonIsDisabled = buildIsDisabled || buildState === 'building';
  const previewButtonIsDisabled = buildButtonIsDisabled || !hasProject;

  let previewTitle = 'Собрать текущую книгу и открыть в новой вкладке';

  if (!hasProject) {
    previewTitle = 'Сначала сохраните проект для предпросмотра';
  }

  return (
    <header className={styles.Header} data-editor-toolbar>
      <ProjectStatus {...projectStatus} />

      <div className={styles.Actions}>
        <ProjectControls {...projectControls} />
        <span className={styles.Separator} />
        <ViewControls {...viewControls} />
        <LibraryControls {...libraryControls} />
        <InsertControls {...insertControls} />

        <button
          type="button"
          disabled={buildButtonIsDisabled}
          onClick={() => onBuild()}
        >
          {buttonBuildLabel}
        </button>

        <button
          type="button"
          disabled={previewButtonIsDisabled}
          title={previewTitle}
          aria-description={previewTitle}
          onClick={() => onPreview()}
        >
          Предпросмотр
        </button>

        {!hasProject && (
          <small>
            Сначала сохраните проект для предпросмотра
          </small>
        )}
      </div>
    </header>
  );
};
