import { useId } from 'react';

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
  readerPath: string | null;
  readerNotice: string;
  onBuild: () => Promise<void>;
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
    readerPath,
    readerNotice,
    onBuild,
  } = build;

  let buttonBuildLabel = 'Собрать книгу';

  if (buildState === 'building') {
    buttonBuildLabel = 'Сборка...';
  }

  const buildButtonIsDisabled = buildIsDisabled || buildState === 'building';
  const readerIsDisabled = !readerPath || buildState === 'building';
  const readerNoticeId = useId();

  let readerDescription: string | undefined;

  if (readerNotice) {
    readerDescription = readerNoticeId;
  }

  const handleOpenReader = () => {
    if (readerPath && !readerIsDisabled) {
      window.open(readerPath, '_blank', 'noopener,noreferrer');
    }
  };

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

        <div className={styles.ReaderControl}>
          <button
            type="button"
            disabled={readerIsDisabled}
            aria-describedby={readerDescription}
            onClick={handleOpenReader}
          >
            Открыть собранную книгу
          </button>

          <span id={readerNoticeId} role="status">
            {readerNotice}
          </span>
        </div>
      </div>
    </header>
  );
};
