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

export const useBookBuild = ({
  session,
  disabled,
  hasProject,
  saveCurrentProject,
  setIsProjectBusy,
  setProjectMessage,
}: UseBookBuildParams) => {
  const [attempt, setAttempt] = useState<{ session: number; state: BuildState }>({
    session,
    state: 'idle',
  });

  const building = useRef(false);

  let state: BuildState = 'idle';

  if (attempt.session === session) {
    state = attempt.state;
  }

  const runBuild = async (openPreview: boolean) => {
    if (disabled || building.current) {
      return;
    }

    let reader: Window | null = null;

    // Reserve the tab in the click handler, before awaiting save or build.
    if (openPreview) {
      if (!hasProject) {
        setProjectMessage('Сначала сохраните проект для предпросмотра');

        return;
      }

      reader = window.open('about:blank', '_blank');

      if (!reader) {
        setProjectMessage('Разрешите открытие новых вкладок для предпросмотра');

        return;
      }

      reader.opener = null;
      if (reader.document.body) {
        reader.document.body.textContent = 'Собираем книгу...';
      }
    }

    building.current = true;
    setIsProjectBusy(true);
    setAttempt({ session, state: 'building' });

    try {
      const saved = await saveCurrentProject();

      if (!saved) {
        setAttempt({ session, state: 'idle' });

        return;
      }

      const result = await buildProject(saved.storage, openPreview);
      const messages = result.warnings.map(({ message }) => message);

      setProjectMessage(messages.join('\n'));

      if (reader) {
        if (!result.readerUrl) {
          throw new Error('Не удалось получить адрес предпросмотра');
        }

        if (!reader.closed) {
          reader.location.replace(result.readerUrl);
        }

        reader = null;
      }

      setAttempt({ session, state: 'success' });
    } catch (error) {
      if (isAbortError(error)) {
        setAttempt({ session, state: 'idle' });

        return;
      }

      console.error('[book-builder]', error);

      const message = error instanceof Error ? error.message : String(error);

      setAttempt({ session, state: 'error' });
      setProjectMessage(message);
    } finally {
      reader?.close();
      building.current = false;
      setIsProjectBusy(false);
    }
  };

  return {
    state,
    disabled,
    hasProject,
    onBuild: () => runBuild(false),
    onPreview: () => runBuild(true),
  };
};
