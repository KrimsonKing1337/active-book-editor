import { useCallback, useRef } from 'react';

import type { Editor } from '@tiptap/core';

import type { BookDocument } from '@active-book/book-builder/book';

import type {
  BookProject,
  OpenedBookProject,
  PendingLocalProject,
} from '@project/@types';

import {
  clearCurrentProject,
  continueLastProject,
  isAbortError,
  openLocalProject,
} from '@project/projectService';

import { getHasPendingProjectChanges } from '@project/pendingOperations';

import { createEmptyBook } from '../book/documents';
import { getProjectErrorMessage } from '../utils';

import { type ProjectOpenIssue, describeProjectOpenIssue } from '../utils/projectOpenIssue';

import type { StateSetter } from './@types';

type UseProjectActionsParams = {
  editor: Editor | null;
  pendingRestore: PendingLocalProject | null;
  isDirty: boolean;
  isProjectBusy: boolean;
  clearAutosaveTimer: () => void;
  replaceDocument: (document: BookDocument) => void;
  saveCurrentProject: () => Promise<BookProject | null>;
  waitForSaves: () => Promise<void>;

  setProject: StateSetter<BookProject | null>;
  setPendingRestore: StateSetter<PendingLocalProject | null>;
  setIsProjectBusy: StateSetter<boolean>;
  setProjectMessage: StateSetter<string>;
  setProjectOpenIssue: StateSetter<ProjectOpenIssue | null>;
};

export const useProjectActions = ({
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
}: UseProjectActionsParams) => {
  const projectActionInProgress = useRef(false);

  const confirmDiscardChanges = useCallback(() => {
    if (!isDirty && !getHasPendingProjectChanges()) {
      return true;
    }

    return window.confirm('Есть несохранённые изменения. Продолжить и потерять их?');
  }, [isDirty]);

  const beginProjectAction = useCallback((confirmChanges = false) => {
    if (isProjectBusy || projectActionInProgress.current) {
      return false;
    }

    if (confirmChanges && !confirmDiscardChanges()) {
      return false;
    }

    projectActionInProgress.current = true;
    setIsProjectBusy(true);

    return true;
  }, [
    isProjectBusy,
    confirmDiscardChanges,
    setIsProjectBusy,
  ]);

  const finishProjectAction = useCallback(() => {
    projectActionInProgress.current = false;
    setIsProjectBusy(false);
  }, [setIsProjectBusy]);

  const applyOpenedProject = useCallback(({ project, document }: OpenedBookProject) => {
    replaceDocument(document);

    setProject(project);
    setProjectMessage('Проект открыт');
    setProjectOpenIssue(null);
    setPendingRestore(null);
  }, [
    replaceDocument,
    setProject,
    setPendingRestore,
    setProjectMessage,
    setProjectOpenIssue,
  ]);

  const handleNewProject = useCallback(async () => {
    if (!editor || !beginProjectAction(true)) {
      return;
    }

    clearAutosaveTimer();

    try {
      await waitForSaves();
      await clearCurrentProject();

      setProjectMessage('Новый несохранённый проект');

      setProject(null);
      setPendingRestore(null);
      setProjectOpenIssue(null);

      replaceDocument(createEmptyBook());
    } finally {
      finishProjectAction();
    }
  }, [
    editor,
    clearAutosaveTimer,
    replaceDocument,
    waitForSaves,
    setProject,
    setPendingRestore,
    beginProjectAction,
    finishProjectAction,
    setProjectMessage,
    setProjectOpenIssue,
  ]);

  const handleOpenProject = useCallback(async () => {
    if (!editor || !beginProjectAction(true)) {
      return;
    }

    clearAutosaveTimer();

    try {
      await waitForSaves();

      const openedProject = await openLocalProject();

      applyOpenedProject(openedProject);
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      console.error('[project] Open failed.', error);

      setProjectOpenIssue(describeProjectOpenIssue('open', error));
    } finally {
      finishProjectAction();
    }
  }, [
    editor,
    clearAutosaveTimer,
    applyOpenedProject,
    waitForSaves,
    beginProjectAction,
    finishProjectAction,
    setProjectOpenIssue,
  ]);

  const handleSaveProject = useCallback(async () => {
    if (!beginProjectAction()) {
      return;
    }

    try {
      await saveCurrentProject();
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      console.error('[project] Save failed.', error);

      const errorMessage = getProjectErrorMessage(error);

      setProjectMessage(errorMessage);
    } finally {
      finishProjectAction();
    }
  }, [
    saveCurrentProject,
    beginProjectAction,
    finishProjectAction,
    setProjectMessage,
  ]);

  const handleContinueLastProject = useCallback(async () => {
    if (!pendingRestore || !editor || !beginProjectAction(true)) {
      return;
    }

    clearAutosaveTimer();

    try {
      await waitForSaves();

      const openedProject = await continueLastProject(pendingRestore);

      if (!openedProject) {
        setProjectOpenIssue({
          operation: 'continue',
          title: 'Не удалось открыть последний проект',
          directoryName: pendingRestore.name,
          reason: 'Нет разрешения на чтение и запись',
          recovery: 'Разрешите доступ при повторном открытии или выберите другую папку',
        });

        return;
      }

      applyOpenedProject(openedProject);
    } catch (error) {
      console.error('[project] Continue failed.', error);

      setProjectOpenIssue(describeProjectOpenIssue('continue', error));
    } finally {
      finishProjectAction();
    }
  }, [
    editor,
    pendingRestore,
    clearAutosaveTimer,
    applyOpenedProject,
    waitForSaves,
    beginProjectAction,
    finishProjectAction,
    setProjectOpenIssue,
  ]);

  const handleForgetLastProject = useCallback(async () => {
    if (!beginProjectAction()) {
      return;
    }

    try {
      await clearCurrentProject();

      setPendingRestore(null);
      setProjectMessage('Новый несохранённый проект');

      setProjectOpenIssue((current) => {
        if (current?.operation === 'restore' || current?.operation === 'continue') {
          return null;
        }

        return current;
      });
    } finally {
      finishProjectAction();
    }
  }, [
    setPendingRestore,
    beginProjectAction,
    finishProjectAction,
    setProjectMessage,
    setProjectOpenIssue,
  ]);

  return {
    handleNewProject,
    handleOpenProject,
    handleSaveProject,
    handleContinueLastProject,
    handleForgetLastProject,
  };
};
