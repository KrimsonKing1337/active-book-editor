import { useRef, useState } from 'react';

import { buildProject } from '@build/buildProject';

import type { BookProject } from '@project/@types';
import { isAbortError } from '@project/projectService';

import type { BuildState } from '../@types';

import type { StateSetter } from './@types';

type UseBookBuildParams = {
  session: number;
  disabled: boolean;
  hasProject: boolean;
  saveCurrentProject: () => Promise<BookProject | null>;
  setIsProjectBusy: StateSetter<boolean>;
  setProjectMessage: StateSetter<string>;
};

type BuildAttempt = {
  session: number;
  state: BuildState;
};

export const useBookBuild = ({
  session,
  disabled,
  hasProject,
  saveCurrentProject,
  setIsProjectBusy,
  setProjectMessage,
}: UseBookBuildParams) => {
  const [attempt, setAttempt] = useState<BuildAttempt>({
    session,
    state: 'idle',
  });

  const isBuildingRef = useRef(false);

  let state: BuildState = 'idle';

  if (attempt.session === session) {
    state = attempt.state;
  }

  const runBuild = async (reader: Window | null) => {
    const shouldOpenPreview = reader !== null;
    let pendingReader = reader;

    isBuildingRef.current = true;
    setIsProjectBusy(true);
    setAttempt({ session, state: 'building' });

    try {
      const saved = await saveCurrentProject();

      if (!saved) {
        setAttempt({ session, state: 'idle' });

        return;
      }

      const result = await buildProject(saved.storage, shouldOpenPreview);
      const messages = result.warnings.map(({ message }) => message);
      const projectMessage = messages.join('\n');

      setProjectMessage(projectMessage);

      if (pendingReader) {
        const { readerUrl } = result;

        if (!readerUrl) {
          throw new Error('Не удалось получить адрес предпросмотра');
        }

        if (!pendingReader.closed) {
          pendingReader.location.replace(readerUrl);
        }

        // The Reader owns this tab now; the error cleanup must not close it.
        pendingReader = null;
      }

      setAttempt({ session, state: 'success' });
    } catch (error) {
      if (isAbortError(error)) {
        setAttempt({ session, state: 'idle' });

        return;
      }

      console.error('[book-builder]', error);

      let message: string;

      if (error instanceof Error) {
        message = error.message;
      } else {
        message = String(error);
      }

      setAttempt({ session, state: 'error' });
      setProjectMessage(message);
    } finally {
      pendingReader?.close();
      isBuildingRef.current = false;
      setIsProjectBusy(false);
    }
  };

  const handleBuild = async () => {
    if (disabled || isBuildingRef.current) {
      return;
    }

    await runBuild(null);
  };

  const handlePreview = async () => {
    if (disabled || isBuildingRef.current) {
      return;
    }

    if (!hasProject) {
      setProjectMessage('Сначала сохраните проект для предпросмотра');

      return;
    }

    // Reserve the tab in the click handler, before awaiting save or build.
    const reader = window.open('about:blank', '_blank');

    if (!reader) {
      setProjectMessage('Разрешите открытие новых вкладок для предпросмотра');

      return;
    }

    reader.opener = null;

    const { body } = reader.document;

    if (body) {
      body.textContent = 'Собираем книгу...';
    }

    await runBuild(reader);
  };

  return {
    state,
    disabled,
    hasProject,
    onBuild: handleBuild,
    onPreview: handlePreview,
  };
};
