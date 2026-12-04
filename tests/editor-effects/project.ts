import { expect, vi } from 'vitest';
import { page } from 'vitest/browser';

import type { BookDocument } from '@active-book/book-builder/book';

import { getHasPendingProjectChanges } from '@project/pendingOperations';
import { clearLastProjectHandle } from '@project/storage';

import { effectToDraft } from '@components/EditorScreen/components/PageEffects/context/drafts';

import book from '../fixtures/effects-book/book.json?raw';
import herb from '../fixtures/effects-book/assets/herb.svg?raw';

export const savedPageEffects = (book: BookDocument, pageId = book.pages[0].id) => {
  const effects = book.effects.filter((effect) => effect.pageIds.includes(pageId)).map(effectToDraft);

  return {
    background: effects.filter((effect) => effect.type === 'background'),
    frame: effects.filter((effect) => effect.type === 'frame'),
    vibration: effects.filter((effect) => effect.type === 'vibration'),
    flashlight: effects.filter((effect) => effect.type === 'flashlight'),
  };
};

type WriteFileAttrs = {
  dir: FileSystemDirectoryHandle;
  name: string;
  content: string;
};

const writeFile = async ({
  dir,
  name,
  content,
}: WriteFileAttrs) => {
  const fileHandle = await dir.getFileHandle(name, { create: true });
  const writableStream = await fileHandle.createWritable();

  await writableStream.write(content);
  await writableStream.close();
};

export const writeBookFixture = async (directory: FileSystemDirectoryHandle, document: BookDocument) => {
  await writeFile({
    dir: directory,
    name: 'book.json',
    content: JSON.stringify(document),
  });
};

export const createProject = async ({ empty = false } = {}) => {
  await clearLastProjectHandle();
  localStorage.clear();

  const projectRootName = `effects-${crypto.randomUUID()}`;
  const storageRoot = await navigator.storage.getDirectory();

  const projectRoot = await storageRoot.getDirectoryHandle(projectRootName, { create: true });
  // Keep the visible name stable without sharing files between test projects.
  const projectDirectory = await projectRoot.getDirectoryHandle('effects-book', { create: true });
  const assetsDirectory = await projectDirectory.getDirectoryHandle('assets', { create: true });

  if (!empty) {
    await writeFile({
      dir: projectDirectory,
      name: 'book.json',
      content: book,
    });
  }

  await writeFile({
    dir: projectDirectory,
    name: 'package.json',
    content: '{"private":true,"dependencies":{}}',
  });

  await writeFile({
    dir: assetsDirectory,
    name: 'herb.svg',
    content: herb,
  });

  // Only the OS folder picker/confirmation are replaced. Storage and IndexedDB are real.
  const pickDirectory = vi.fn(async () => projectDirectory);

  vi.stubGlobal('showDirectoryPicker', pickDirectory);
  vi.spyOn(window, 'confirm').mockReturnValue(true);

  const readDocument = async (): Promise<BookDocument> => {
    const fileHandle = await projectDirectory.getFileHandle('book.json');
    const file = await fileHandle.getFile();

    return JSON.parse(await file.text());
  };

  const readEffects = async () => {
    const document = await readDocument();

    return savedPageEffects(document);
  };

  const save = async () => {
    const dialog = page.getByRole('dialog', { name: 'Эффекты страницы' });

    if (dialog.query()) {
      await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
      await expect.element(page.getByRole('dialog', { name: 'Эффекты страницы' })).not.toBeInTheDocument();
    }

    const saveButton = page.getByRole('button', { name: 'Сохранить', exact: true });

    await saveButton.click();
    await expect.element(saveButton).toBeEnabled();
    await expect.element(page.getByText('Сохранено', { exact: true })).toBeVisible();

    return readEffects();
  };

  const dispose = async () => {
    await clearLastProjectHandle();
    // Unmount cancels future autosaves, but an open OPFS writer still has to close.
    await expect.poll(getHasPendingProjectChanges, { message: 'Project writes must finish before OPFS cleanup' })
      .toBe(false);
    await storageRoot.removeEntry(projectRootName, { recursive: true });
  };

  return {
    name: projectDirectory.name,
    directory: projectDirectory,
    pickDirectory,
    readDocument,
    readEffects,
    save,
    dispose,
  };
};
