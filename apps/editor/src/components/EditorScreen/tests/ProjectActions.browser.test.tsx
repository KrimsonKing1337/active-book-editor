import { StrictMode } from 'react';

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

import type { BookDocument } from '@active-book/book-builder/book';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import { LocalProjectStorage } from '@project/storage';

import { reportContentError } from '@components/ContentValidation/utils/errors';

import { EditorScreen } from '../EditorScreen';
import { structureBook } from '../book/tests/structureFixture';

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

test('recovers saving after a storage failure and preserves the book on cancelled project picker', async () => {
  project = await createProject({ empty: true });
  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );
  const save = page.getByRole('button', { name: 'Сохранить', exact: true });

  await expect.element(save).toBeEnabled();
  await save.click();
  await expect.element(save).toBeEnabled();
  const editor = workspaceEditor();

  editor.commands.insertContent('Сохраняемая история');
  const failure = new DOMException('Disk write failed', 'NotAllowedError');
  const write = vi.spyOn(LocalProjectStorage.prototype, 'writeBook').mockRejectedValueOnce(failure);
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  await save.click();
  await expect.element(save).toBeEnabled();
  await expect.element(page.getByText(
    'Не удалось выполнить операцию с проектом. Подробности — в консоли',
    { exact: true },
  )).toBeVisible();
  expect(error).toHaveBeenCalledExactlyOnceWith('[project] Save failed.', failure);
  const unload = new Event('beforeunload', { cancelable: true });

  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  await save.click();
  await expect.element(save).toBeEnabled();
  await expect.element(page.getByText('Сохранено', { exact: true })).toBeVisible();
  expect(write).toHaveBeenCalledTimes(2);
  const saved = await project.readDocument();

  expect(JSON.stringify(saved)).toContain('Сохраняемая история');
  project.pickDirectory.mockRejectedValueOnce(new DOMException('Picker cancelled', 'AbortError'));
  await page.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await expect.element(save).toBeEnabled();
  expect(project.pickDirectory).toHaveBeenCalledTimes(2);
  expect(workspaceEditor()).toBe(editor);
  expect(editor.getText()).toContain('Сохраняемая история');
  expect(await project.readDocument()).toEqual(saved);
  expect(error).toHaveBeenCalledTimes(1);
});

test('open failures and picker cancellation preserve the book until a repaired project opens', async () => {
  project = await createProject();
  const repaired = structureBook(['Исправленная книга']);
  const broken = await project.directory.getDirectoryHandle('broken-book', { create: true });

  await writeBookFixture(broken, { ...repaired, pages: [] });
  render(<EditorScreen />);
  const open = page.getByRole('button', { name: 'Открыть проект', exact: true });
  const save = page.getByRole('button', { name: 'Сохранить', exact: true });
  const notice = page.getByRole('region', { name: 'Ошибка открытия' });
  const contentError = page.getByText(/^Содержимое не изменено/);

  await expect.element(open).toBeEnabled();
  await open.click();
  await expect.element(page.getByText('Проект открыт', { exact: true })).toBeVisible();
  const editor = workspaceEditor();
  const original = editor.getJSON();

  act(() => reportContentError(editor, new Error('Вставка содержимого отклонена')));
  await expect.element(contentError).toBeVisible();

  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

  project.pickDirectory.mockResolvedValueOnce(broken);
  await open.click();
  await expect.element(notice).toHaveTextContent('Папка "broken-book"');
  await expect.element(notice).toHaveTextContent('Структура book.json не соответствует формату ActiveBook');
  await notice.getByText('Технические подробности', { exact: true }).click();
  await expect.element(notice.getByText(/pages: expected at least one page/)).toBeVisible();
  await expect.element(contentError).toBeVisible();
  expect(editor.getJSON()).toEqual(original);

  project.pickDirectory.mockRejectedValueOnce(new DOMException('Picker cancelled', 'AbortError'));
  await open.click();
  await expect.element(open).toBeEnabled();
  await expect.element(notice).toHaveTextContent('Папка "broken-book"');
  await expect.element(contentError).toBeVisible();
  expect(errors).toHaveBeenCalledTimes(1);

  await save.click();
  await expect.element(save).toBeEnabled();
  await expect.element(notice).toHaveTextContent('Папка "broken-book"');
  await expect.element(contentError).toBeVisible();
  expect(editor.getJSON()).toEqual(original);

  await notice.getByRole('button', { name: 'Закрыть сообщение об ошибке открытия' }).click();
  await expect.element(open).toHaveFocus();
  await expect.element(notice).not.toBeInTheDocument();
  await expect.element(contentError).toBeVisible();
  expect(editor.getJSON()).toEqual(original);

  const handle = await broken.getFileHandle('book.json');
  const writer = await handle.createWritable();

  await writer.write('{');
  await writer.close();
  project.pickDirectory.mockResolvedValueOnce(broken);
  await open.click();
  await expect.element(notice).toHaveTextContent('В book.json ошибка синтаксиса JSON');
  await expect.element(contentError).toBeVisible();

  await writeBookFixture(broken, repaired);
  project.pickDirectory.mockResolvedValueOnce(broken);
  await open.click();
  await expect.element(page.getByText('broken-book', { exact: true })).toBeVisible();
  await expect.element(notice).not.toBeInTheDocument();
  await expect.element(contentError).not.toBeInTheDocument();
  expect(editor.getJSON()).toEqual(repaired.pages[0].document);
});

test('rejects a project with segments and preserves it when saving a previously open copy', async () => {
  project = await createProject();
  render(<EditorScreen />);
  const open = page.getByRole('button', { name: 'Открыть проект', exact: true });
  const save = page.getByRole('button', { name: 'Сохранить', exact: true });
  const notice = page.getByRole('region', { name: 'Ошибка открытия' });

  await expect.element(open).toBeEnabled();
  await open.click();
  await expect.element(save).toBeEnabled();
  const editor = workspaceEditor();
  const original = editor.getJSON();
  const book = structureBook(['Обычная страница', 'Страница с сегментом']);
  const document = book.pages[1].document;

  document.content = [
    {
      type: 'segment',
      attrs: { id: 'later', label: 'Выбрать сегмент' },
      content: [{ type: 'paragraph' }],
    },
  ];

  await writeBookFixture(project.directory, book);
  const handle = await project.directory.getFileHandle('book.json');
  const source = await handle.getFile();
  const originalBytes = await source.text();
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

  await open.click();
  await expect.element(notice).toHaveTextContent('В книге есть сегменты');
  expect(workspaceEditor()).toBe(editor);
  expect(editor.getJSON()).toEqual(original);

  await save.click();
  await expect.element(save).toBeEnabled();
  expect(errors).toHaveBeenLastCalledWith('[project] Save failed.', expect.any(Error));
  const saved = await handle.getFile();

  expect(await saved.text()).toBe(originalBytes);
});

test('serializes opening and saving while a directory read is pending', async () => {
  project = await createProject();
  const data = await project.readDocument();
  let resolveRead: (book: BookDocument) => void = () => {};

  vi.spyOn(LocalProjectStorage.prototype, 'readBook').mockImplementationOnce(() => {
    return new Promise((resolve) => {
      resolveRead = resolve;
    });
  });
  render(<EditorScreen />);
  const open = page.getByRole('button', { name: 'Открыть проект', exact: true });
  const save = page.getByRole('button', { name: 'Сохранить', exact: true });

  await expect.element(open).toBeEnabled();
  act(() => {
    (open.element() as HTMLButtonElement).click();
    (open.element() as HTMLButtonElement).click();
    (save.element() as HTMLButtonElement).click();
  });
  await expect.element(open).toBeDisabled();
  await expect.poll(() => project.pickDirectory.mock.calls.length).toBe(1);

  resolveRead(data);
  await expect.element(open).toBeEnabled();
  expect(workspaceEditor().getJSON()).toEqual(data.pages[0].document);
});

test.each([
  { command: 'Новый проект', expectedText: '' },
  { command: 'Открыть проект', expectedText: 'Другой проект' },
])('$command waits for old autosave before switching sessions', async ({ command, expectedText }) => {
  project = await createProject();
  const nextDirectory = await project.directory.getDirectoryHandle('next-project', { create: true });
  const nextBook = structureBook(['Другой проект']);
  await writeBookFixture(nextDirectory, nextBook);

  render(<EditorScreen />);
  const open = page.getByRole('button', { name: 'Открыть проект', exact: true });
  const editor = page.getByRole('textbox', { name: 'Текст страницы', exact: true });

  await open.click();
  await expect.element(page.getByText('Проект открыт', { exact: true })).toBeVisible();
  let startClose = () => {};
  const closing = new Promise<void>((resolve) => {
    startClose = resolve;
  });
  let finishWrite = () => {};
  const writeGate = new Promise<void>((resolve) => {
    finishWrite = resolve;
  });
  const closeFile = FileSystemWritableFileStream.prototype.close;
  const close = vi.spyOn(FileSystemWritableFileStream.prototype, 'close').mockImplementationOnce(async function (
    this: FileSystemWritableFileStream,
  ) {
    startClose();
    await writeGate;
    await closeFile.call(this);
  });

  const switchProject = page.getByRole('button', { name: command, exact: true });
  project.pickDirectory.mockResolvedValueOnce(nextDirectory);

  try {
    await editor.fill('Запись прежнего проекта');
    await closing;
    await switchProject.click();
    await expect.element(switchProject).toBeDisabled();
    expect(project.pickDirectory).toHaveBeenCalledTimes(1);
    await expect.element(editor).toHaveTextContent('Запись прежнего проекта');
  } finally {
    finishWrite();
  }

  await expect.element(switchProject).toBeEnabled();
  expect(workspaceEditor().getText()).toBe(expectedText);
  expect(JSON.stringify(await project.readDocument())).toContain('Запись прежнего проекта');
  const nextHandle = await nextDirectory.getFileHandle('book.json');
  const nextFile = await nextHandle.getFile();

  expect(JSON.parse(await nextFile.text())).toEqual(nextBook);
  expect(close).toHaveBeenCalledTimes(1);
});
