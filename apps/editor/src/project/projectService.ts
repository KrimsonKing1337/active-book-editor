import type { BookDocument } from '@active-book/book-builder/book';

import {
  FileSystemAccessUnsupportedError,
  InvalidProjectError,
  ProjectOpenError,
  isAbortError,
} from './errors';

import type {
  DirectoryPickerWindow,
  ProjectDirectoryHandle,
  ProjectPermissionState,
} from './@types/fileSystemAccess';

import {
  LocalProjectStorage,
  clearLastProjectHandle,
  getLastProjectHandle,
  saveLastProjectHandle,
} from './storage';

import type {
  BookProject,
  OpenedBookProject,
  PendingLocalProject,
  RestoreLastProjectResult,
} from './@types';

const pickProjectDirectory = async (): Promise<ProjectDirectoryHandle> => {
  if (!('showDirectoryPicker' in window)) {
    throw new FileSystemAccessUnsupportedError();
  }

  const directoryPickerWindow = window as DirectoryPickerWindow;

  return directoryPickerWindow.showDirectoryPicker({
    id: 'active-book-project',
    mode: 'readwrite',
  });
};

const queryWritePermission = async (
  handle: ProjectDirectoryHandle,
): Promise<ProjectPermissionState> => {
  if (typeof handle.queryPermission !== 'function') {
    return 'prompt';
  }

  return handle.queryPermission({
    mode: 'readwrite',
  });
};

const requestWritePermission = async (
  handle: ProjectDirectoryHandle,
): Promise<ProjectPermissionState> => {
  if (typeof handle.requestPermission !== 'function') {
    return 'denied';
  }

  return handle.requestPermission({ mode: 'readwrite' });
};

const rememberProject = async (
  handle: ProjectDirectoryHandle,
): Promise<void> => {
  try {
    await saveLastProjectHandle(handle);
  } catch (error) {
    console.warn('[project] Could not remember the last project.', error);
  }
};

const forgetProject = async (): Promise<void> => {
  try {
    await clearLastProjectHandle();
  } catch (error) {
    console.warn('[project] Could not clear the last project.', error);
  }
};

const openProjectFromHandle = async (
  directoryHandle: ProjectDirectoryHandle,
  remember = true,
): Promise<OpenedBookProject> => {
  const storage = new LocalProjectStorage(directoryHandle);

  const document = await storage.readBook().catch((error: unknown) => {
    if (error instanceof InvalidProjectError) {
      error.directoryName = directoryHandle.name;

      throw error;
    }

    throw new ProjectOpenError(directoryHandle.name, error);
  });

  if (remember) {
    await rememberProject(directoryHandle);
  }

  const project = {
    name: storage.name,
    storage,
  };

  return {
    project,
    document,
  };
};

export const createLocalProject = async (
  document: BookDocument,
): Promise<BookProject> => {
  const directoryHandle = await pickProjectDirectory();
  const storage = new LocalProjectStorage(directoryHandle);

  await storage.initialize(document);
  await rememberProject(directoryHandle);

  return {
    name: storage.name,
    storage,
  };
};

export const openLocalProject = async (): Promise<OpenedBookProject> => {
  const directoryHandle = await pickProjectDirectory();

  return openProjectFromHandle(directoryHandle);
};

export const saveProject = async (
  project: BookProject,
  document: BookDocument,
): Promise<void> => {
  await project.storage.writeBook(document);
};

export const clearCurrentProject = async (): Promise<void> => {
  await forgetProject();
};

export const restoreLastProject = async (): Promise<RestoreLastProjectResult> => {
  let directoryHandle: ProjectDirectoryHandle | null;

  try {
    directoryHandle = await getLastProjectHandle();
  } catch (error) {
    console.warn('[project] Could not read the last project.', error);

    return {
      status: 'none',
    };
  }

  if (!directoryHandle) {
    return {
      status: 'none',
    };
  }

  const permission = await queryWritePermission(directoryHandle).catch((error: unknown) => {
    throw new ProjectOpenError(directoryHandle.name, error);
  });

  if (permission === 'granted') {
    const openedProject = await openProjectFromHandle(directoryHandle, false);

    return {
      status: 'opened',
      openedProject,
    };
  }

  if (permission === 'prompt' || permission === 'denied') {
    const project: PendingLocalProject = {
      name: directoryHandle.name,
      directoryHandle,
    };

    return {
      status: 'permission-required',
      project,
    };
  }

  return {
    status: 'unavailable',
  };
};

export const continueLastProject = async (
  pendingProject: PendingLocalProject,
): Promise<OpenedBookProject | null> => {
  const permission = await requestWritePermission(pendingProject.directoryHandle)
    .catch((error: unknown) => {
      throw new ProjectOpenError(pendingProject.name, error);
    });

  if (permission !== 'granted') {
    return null;
  }

  return openProjectFromHandle(pendingProject.directoryHandle);
};

export {
  isAbortError,
};
