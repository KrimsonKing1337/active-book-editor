import { useEffect, useState } from 'react';

import { READER_INVALIDATED_EVENT } from '@active-book/book-builder/server/constants';

import { buildProject } from '@build/buildProject';

import { isAbortError } from '@project/projectService';

import type { BuildState } from '../@types';

import type { SavedBookSnapshot, StateSetter } from './@types';

type BuildAttempt = {
  session: number
} & (
  | {
    state: Exclude<BuildState, 'success'>;
  }
  | {
    state: 'success';
    buildId: string;
    readerPath: string;
    revision: number;
    librariesRevision: number;
  }
);

type UseBookBuildParams = {
  session: number;
  revision: number;
  librariesRevision: number;
  disabled: boolean;
  saveProjectSnapshot: () => Promise<SavedBookSnapshot | null>;
  setIsProjectBusy: StateSetter<boolean>;
  setProjectMessage: StateSetter<string>;
};

const getReaderNotice = (state: BuildState, isStale: boolean): string => {
  switch (state) {
    case 'building': return 'Дождитесь окончания сборки.';
    case 'error': return 'После ошибки нужна новая успешная сборка.';
    case 'unavailable': return 'Результат недоступен. Соберите книгу снова.';

    case 'success': {
      if (isStale) {
        return 'Сборка без последних изменений.';
      }

      return '';
    }

    default: return 'Сначала соберите книгу.';
  }
};

export const useBookBuild = ({
  session,
  revision,
  librariesRevision,
  disabled,
  saveProjectSnapshot,
  setIsProjectBusy,
  setProjectMessage,
}: UseBookBuildParams) => {
  const [attempt, setAttempt] = useState<BuildAttempt | null>(null);

  let current: BuildAttempt | null = null;

  if (attempt?.session === session) {
    current = attempt;
  }

  useEffect(() => {
    if (current?.state !== 'success') {
      return;
    }

    const request = new AbortController();

    const invalidate = (buildId: string) => {
      if (buildId !== current.buildId || request.signal.aborted) {
        return;
      }

      setAttempt((latest) => {
        if (latest === current) {
          return {
            session: current.session,
            state: 'unavailable',
          };
        }

        return latest;
      });
    };
    const verify = async () => {
      try {
        const response = await fetch(current.readerPath, {
          method: 'HEAD',
          signal: request.signal,
        });

        if (!response.ok) {
          invalidate(current.buildId);
        }
      } catch {
        invalidate(current.buildId);
      }
    };

    window.addEventListener('focus', verify);

    import.meta.hot?.on('vite:ws:connect', verify);
    import.meta.hot?.on(READER_INVALIDATED_EVENT, invalidate);

    void verify();

    return () => {
      request.abort();

      window.removeEventListener('focus', verify);

      import.meta.hot?.off('vite:ws:connect', verify);
      import.meta.hot?.off(READER_INVALIDATED_EVENT, invalidate);
    };
  }, [current]);

  const state = current?.state ?? 'idle';

  let readerPath: string | null = null;
  let isStale = false;

  if (current?.state === 'success') {
    readerPath = current?.readerPath;

    const revisionIsTheSame = current?.revision === revision;
    const libRevisionIsTheSame = current?.librariesRevision === librariesRevision;

    isStale = !revisionIsTheSame || !libRevisionIsTheSame;
  }

  const onBuild = async () => {
    if (disabled || state === 'building') {
      return;
    }

    setIsProjectBusy(true);
    setAttempt({ session, state: 'building' });

    try {
      const saved = await saveProjectSnapshot();

      if (!saved) {
        setAttempt(null);

        return;
      }

      const result = await buildProject(saved.project.storage);
      const messages = result.warnings.map(({ message }) => message);

      setProjectMessage(messages.join('\n'));

      setAttempt({
        session,
        state: 'success',
        buildId: result.buildId,
        readerPath: result.readerPath,
        revision: saved.revision,
        librariesRevision,
      });
    } catch (error) {
      if (isAbortError(error)) {
        setAttempt(null);

        return;
      }

      console.error('[book-builder]', error);

      const message = error instanceof Error ? error.message : String(error);

      setAttempt({ session, state: 'error' });
      setProjectMessage(message);
    } finally {
      setIsProjectBusy(false);
    }
  };

  const readerNotice = getReaderNotice(state, isStale);

  return {
    state,
    disabled,
    readerPath,
    readerNotice,
    onBuild,
  };
};
