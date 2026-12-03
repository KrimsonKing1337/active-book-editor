import {
  act,
  cleanup,
  render,
} from '@testing-library/react';

import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page } from 'vitest/browser';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import type { ProjectDirectoryHandle } from '@project/@types/fileSystemAccess';

import { openLocalProject } from '@project/projectService';
import { LocalProjectStorage, getLastProjectHandle } from '@project/storage';

import { EditorScreen } from '../EditorScreen';

import { workspaceEditor } from '../components/EditorWorkspace/tests/utils';

import '@active-book/common/styles';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

test('restoring reports the saved directory on a read failure and succeeds after repair', async () => {
  project = await createProject();
  const valid = await project.readDocument();
  const handle = FileSystemHandle.prototype as FileSystemHandle & Pick<
    ProjectDirectoryHandle,
    'queryPermission' | 'requestPermission'
  >;

  vi.spyOn(handle, 'queryPermission').mockResolvedValue('granted');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await openLocalProject();
  project.pickDirectory.mockClear();
  await writeBookFixture(project.directory, { ...valid, pages: [] });

  const mounted = render(<EditorScreen />);
  const notice = page.getByRole('region', { name: 'Ошибка открытия' });

  await expect.element(notice).toHaveTextContent('Не удалось восстановить последний проект');
  await expect.element(notice).toHaveTextContent(`Папка "${project.name}"`);
  await writeBookFixture(project.directory, valid);
  mounted.unmount();
  render(<EditorScreen />);
  await expect.element(page.getByText('Последний проект открыт', { exact: true })).toBeVisible();
  await expect.element(notice).not.toBeInTheDocument();
  expect(project.pickDirectory).not.toHaveBeenCalled();
  expect(workspaceEditor().getJSON()).toEqual(valid.pages[0].document);
});

test('a permission denial keeps the last project available for a successful retry', async () => {
  project = await createProject();
  const handle = FileSystemHandle.prototype as FileSystemHandle & Pick<
    ProjectDirectoryHandle,
    'queryPermission' | 'requestPermission'
  >;

  vi.spyOn(handle, 'queryPermission').mockResolvedValue('prompt');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const permission = vi.spyOn(handle, 'requestPermission')
    .mockRejectedValueOnce(new DOMException('Permission prompt failed', 'NotAllowedError'))
    .mockResolvedValueOnce('denied')
    .mockResolvedValueOnce('granted');
  await openLocalProject();
  project.pickDirectory.mockClear();
  render(<EditorScreen />);

  const reopen = page.getByRole('button', { name: 'Открыть последний проект', exact: true });
  const notice = page.getByRole('region', { name: 'Ошибка открытия' });

  await expect.element(reopen).toBeEnabled();
  await reopen.click();
  await expect.element(notice).toHaveTextContent('Нет доступа к папке или файлу произведения');
  await expect.element(notice).toHaveTextContent(`Папка "${project.name}"`);
  await reopen.click();
  await expect.element(notice).toHaveTextContent('Нет разрешения на чтение и запись');
  await expect.element(notice).toHaveTextContent(`Папка "${project.name}"`);
  await reopen.click();
  await expect.element(page.getByText('Проект открыт', { exact: true })).toBeVisible();
  await expect.element(notice).not.toBeInTheDocument();
  expect(permission).toHaveBeenCalledTimes(3);
  expect(project.pickDirectory).not.toHaveBeenCalled();
});


test.each([false, true])('forget clears only restoration errors (manual error: %s)', async (manualError) => {
  project = await createProject();
  const valid = await project.readDocument();
  const handle = FileSystemHandle.prototype as FileSystemHandle & Pick<
    ProjectDirectoryHandle,
    'queryPermission' | 'requestPermission'
  >;

  vi.spyOn(handle, 'queryPermission').mockResolvedValue('prompt');
  vi.spyOn(handle, 'requestPermission').mockResolvedValue('denied');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await openLocalProject();
  render(<EditorScreen />);

  const reopen = page.getByRole('button', { name: 'Открыть последний проект', exact: true });
  const forget = page.getByRole('button', { name: 'Не открывать', exact: true });
  const notice = page.getByRole('region', { name: 'Ошибка открытия' });

  await expect.element(reopen).toBeEnabled();
  await reopen.click();
  await expect.element(notice).toHaveTextContent('Нет разрешения на чтение и запись');

  if (manualError) {
    const broken = await project.directory.getDirectoryHandle('broken-book', { create: true });

    await writeBookFixture(broken, { ...valid, pages: [] });
    project.pickDirectory.mockResolvedValueOnce(broken);
    await page.getByRole('button', { name: 'Открыть проект', exact: true }).click();
    await expect.element(notice).toHaveTextContent('Папка "broken-book"');
  }

  await forget.click();
  await expect.element(forget).not.toBeInTheDocument();
  expect(await getLastProjectHandle()).toBeNull();

  if (manualError) {
    await expect.element(notice).toHaveTextContent('Папка "broken-book"');
  } else {
    await expect.element(notice).not.toBeInTheDocument();
  }
});

test('a late read failure from a previous restoration does not appear in the new workspace', async () => {
  project = await createProject();
  await openLocalProject();
  const handle = FileSystemHandle.prototype as FileSystemHandle & Pick<ProjectDirectoryHandle, 'queryPermission'>;

  vi.spyOn(handle, 'queryPermission').mockResolvedValue('granted');
  const loggedError = vi.spyOn(console, 'error').mockImplementation(() => {});
  let rejectOldRead: (error: Error) => void = () => {};
  const read = vi.spyOn(LocalProjectStorage.prototype, 'readBook').mockImplementationOnce(() => {
    return new Promise((_resolve, reject) => {
      rejectOldRead = reject;
    });
  });
  const firstWorkspace = render(<EditorScreen />);

  await expect.poll(() => read.mock.calls.length).toBe(1);
  firstWorkspace.unmount();
  render(<EditorScreen />);
  await expect.element(page.getByText('Последний проект открыт', { exact: true })).toBeVisible();

  await act(async () => rejectOldRead(new Error('Ошибка завершённой операции восстановления')));
  await expect.element(page.getByRole('region', { name: 'Ошибка открытия' })).not.toBeInTheDocument();
  expect(loggedError).not.toHaveBeenCalled();
});
