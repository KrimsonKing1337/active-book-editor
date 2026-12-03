import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page } from 'vitest/browser';

import { compileBookDocument } from '@active-book/book-builder/bookPreparation';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import { EditorScreen } from '../EditorScreen';
import { scopeEffect, structureBook } from '../book/tests/structureFixture';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

const button = (name: string) => page.getByRole('button', { name, exact: true });
const dialog = () => page.getByRole('dialog', { name: 'Эффекты страницы' });
const back = () => dialog().getByRole('button', { name: /Назад/ }).click();
const effectName = () => dialog().getByRole('textbox', { name: /^Название эффекта/ });
const search = () => dialog().getByRole('searchbox', { name: 'Поиск эффектов' });
const range = () => dialog().getByRole('textbox', { name: 'Номера страниц' });

const save = async () => {
  await button('Сохранить').click();
  await expect.element(page.getByText('Сохранено', { exact: true })).toHaveAttribute('aria-hidden', 'false');

  return project.readDocument();
};

const openBook = async (book = structureBook([
  'a',
  'b',
  'c',
])) => {
  await writeBookFixture(project.directory, book);
  await button('Открыть проект').click();
  await expect.element(button('Страница 3')).toBeVisible();
  await button('Эффекты страницы').click();
};

const createFolder = async (name: string) => {
  await button('Создать папку').click();
  await dialog().getByRole('textbox', { name: 'Название папки' }).fill(name);
  await button('Сохранить папку').click();
  await expect.element(button(name)).toHaveAttribute('aria-expanded', 'true');
};

const folderAction = async (name: string, action: string) => {
  const menu = dialog().getByLabelText(`Действия папки ${name}`);

  if (!menu.element().parentElement?.hasAttribute('open')) {
    await menu.click();
  }

  await dialog().getByRole('button', { name: action, exact: true }).click();
};

beforeEach(async () => {
  await page.viewport(1280, 900);
  project = await createProject({ empty: true });
  render(<EditorScreen />);
  await expect.element(button('Открыть проект')).toBeEnabled();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

test('catalog forms and filters survive a page change without remounting', async () => {
  await openBook();

  await search().fill('Незавершённый поиск');
  await button('Создать папку').click();

  const name = dialog().getByRole('textbox', { name: 'Название папки' });

  await name.fill('Новая папка');
  await button('Страница 2').click();

  await expect.element(name).toHaveValue('Новая папка');
  await back();
  await expect.element(search()).toHaveValue('Незавершённый поиск');

  await createFolder('Новая папка');
  await expect.element(button('Новая папка')).toHaveAttribute('aria-expanded', 'true');
});

test('grouped effects survive reopening and compile to current ranges', async () => {
  await openBook();
  await createFolder('Погода');
  const group = () => dialog().getByRole('group', { name: 'Создать эффект в папке Погода' });

  await group().getByRole('button', { name: '+ Vibration', exact: true }).click();
  await button('Добавить вибрацию').click();
  await effectName().fill('Гром');
  await back();

  await button('Страница 2').click();
  await group().getByRole('button', { name: '+ Flashlight', exact: true }).click();
  await button('Добавить вспышку').click();
  await effectName().fill('Молния');
  await back();

  await dialog().getByRole('combobox', { name: 'Сортировка' }).selectOptions('descending');
  await search().fill('Молния');
  await expect.element(dialog().getByRole('button', { name: /^Гром / })).not.toBeInTheDocument();
  await folderAction('Погода', 'Назначить страницы');
  await range().fill('3');
  await expect.element(dialog().getByText(/Эффектов в папке: 2.*Изменятся назначения: 2/)).toBeVisible();
  await button('Применить к папке').click();
  await expect.element(search()).toHaveValue('Молния');
  await expect.element(button('Погода')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(dialog().getByRole('combobox', { name: 'Сортировка' })).toHaveValue('descending');

  await dialog().getByRole('button', { name: /^Молния / }).click();
  await dialog().getByRole('combobox', { name: 'Папка эффекта' }).selectOptions('');
  await effectName().fill('Молния над лесом');
  await back();
  await expect.element(search()).toHaveValue('Молния');
  await dialog().getByRole('button', { name: 'Закрыть', exact: true }).click();
  const authored = await save();

  const authoredAssignments = authored.effects.map(({ folderId, pageIds }) => [folderId, pageIds]);
  expect(authoredAssignments).toEqual([[authored.effectFolders[0].id, ['a', 'c']], [undefined, ['b', 'c']]]);

  await button('Страница 3').click();
  await button('Переместить страницу 3 вверх').click();
  const confirmation = page.getByRole('dialog', { name: 'Переместить страницу 3 на позицию 2?' });
  await expect.element(confirmation.getByText('Гром', { exact: true })).toBeVisible();
  await confirmation.getByRole('button', { name: 'Продолжить', exact: true }).click();
  const saved = await save();

  cleanup();
  render(<EditorScreen />);
  await expect.element(button('Страница 3')).toBeVisible();
  const reopened = await project.readDocument();
  expect(reopened).toEqual(saved);
  const compiled = compileBookDocument(reopened);
  expect(compiled).not.toHaveProperty('effectFolders');
  expect(compiled.hardwareEffects.map(({ id, lifetime }) => ({ id, lifetime }))).toEqual([
    { id: reopened.effects[0].id, lifetime: { type: 'range', range: [{ from: 1, to: 2 }] } },
    { id: reopened.effects[1].id, lifetime: { type: 'range', range: [{ from: 2, to: 3 }] } },
  ]);
  expect(compiled.hardwareEffects.every((entry) => !('folderId' in entry))).toBe(true);
});

test('folder removal applies to all its members while the page filter follows navigation', async () => {
  const folder = { id: crypto.randomUUID(), name: 'Локация' };
  const unused = { id: crypto.randomUUID(), name: 'Пустая' };
  const destructive = { id: crypto.randomUUID(), name: 'Удаляемая' };
  const grouped = { ...scopeEffect(['b'], 'Гром'), folderId: folder.id };
  const hidden = { ...scopeEffect([], 'Без страниц'), folderId: folder.id };
  const removedVisible = { ...scopeEffect(['b'], 'Видимый'), folderId: destructive.id };
  const removedHidden = {
    id: crypto.randomUUID(),
    kind: 'audio' as const,
    name: 'Скрытый',
    folderId: destructive.id,
    pageIds: [],
    options: { src: 'assets/catalog.wav' },
  };
  const assets = await project.directory.getDirectoryHandle('assets', { create: true });
  const resource = await assets.getFileHandle('catalog.wav', { create: true });
  const stream = await resource.createWritable();
  await stream.write('unchanged resource');
  await stream.close();
  const book = { ...structureBook([
    'a',
    'b',
    'c',
  ], [
    grouped,
    hidden,
    removedVisible,
    removedHidden,
  ]), effectFolders: [
    folder,
    unused,
    destructive,
  ] };

  await openBook(book);
  await expect.element(button('Локация')).not.toBeInTheDocument();
  await button('Страница 2').click();
  await expect.element(button('Локация')).toBeVisible();
  await button('Локация').click();
  await expect.element(dialog().getByRole('button', { name: /^Гром / })).toBeVisible();
  await expect.element(button('Пустая')).not.toBeInTheDocument();

  await search().fill('Гром');
  await dialog().getByRole('combobox', { name: 'Сортировка' }).selectOptions('descending');
  const unload = new Event('beforeunload', { cancelable: true });

  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(false);
  await search().fill('');

  await folderAction('Локация', 'Удалить папку');
  await button('Удалить папку вместе с эффектами').click();
  await expect.element(dialog().getByText(/эффектов: 2/)).toBeVisible();
  await button('Отмена').click();
  await button('Удалить только папку').click();
  await button('Подтвердить удаление папки').click();
  const present = await save();
  const kept = [scopeWithoutFolder(grouped), scopeWithoutFolder(hidden)];
  expect(present.effects).toEqual([
    ...kept,
    removedVisible,
    removedHidden,
  ]);
  expect(present.effectFolders).toEqual([unused, destructive]);

  await folderAction('Удаляемая', 'Удалить папку');
  await button('Удалить папку вместе с эффектами').click();
  await expect.element(dialog().getByText(/эффектов: 2/)).toBeVisible();
  await button('Подтвердить удаление папки').click();
  const remaining = await save();
  const retained = await assets.getFileHandle('catalog.wav');
  expect(await (await retained.getFile()).text()).toBe('unchanged resource');
  expect(remaining.effects).toEqual([scopeWithoutFolder(grouped), scopeWithoutFolder(hidden)]);

  await dialog().getByRole('checkbox', { name: 'Все эффекты книги' }).click();
  await folderAction('Пустая', 'Удалить папку');
  await button('Удалить папку вместе с эффектами').click();
  await expect.element(dialog().getByText(/эффектов: 0/)).toBeVisible();
  await button('Подтвердить удаление папки').click();
  expect((await save()).effectFolders).toEqual([]);
});

const scopeWithoutFolder = ({ folderId: _folder, ...effect }: ReturnType<typeof scopeEffect> & {
  folderId: string
}) => {
  return effect;
};
