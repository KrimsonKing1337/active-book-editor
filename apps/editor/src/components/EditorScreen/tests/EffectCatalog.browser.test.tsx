import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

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
const back = () => dialog().getByRole('button', { name: 'К каталогу', exact: true }).click();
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
  const menuName = `Действия папки ${name}`;

  await button(menuName).click();
  await dialog().getByRole('group', { name: menuName }).getByRole('button', { name: action, exact: true }).click();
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
  const createInFolder = 'Создать эффект в папке Погода';
  const group = () => dialog().getByRole('group', { name: createInFolder });

  await button(createInFolder).click();
  await group().getByRole('button', { name: 'Вибрация', exact: true }).click();
  await button('Добавить вибрацию').click();
  await effectName().fill('Гром');
  await back();

  await button('Страница 2').click();
  await button(createInFolder).click();
  await group().getByRole('button', { name: 'Вспышка', exact: true }).click();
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
  await dialog().getByText('Папка и UUID', { exact: true }).click();
  await dialog().getByRole('combobox', { name: 'Папка эффекта' }).selectOptions('');
  await effectName().fill('Молния над лесом');
  await back();
  await expect.element(search()).toHaveValue('Молния');
  await dialog().getByRole('button', { name: 'Закрыть', exact: true }).click();
  const authored = await save();

  const authoredAssignments = authored.effects.map(({ folderId, pageIds }) => [folderId, pageIds]);
  expect(authoredAssignments).toEqual([[authored.effectFolders[0].id, ['a', 'c']], [undefined, ['b', 'c']]]);

  await button('Страница 3').click();
  await button('Переместить страницу 3 влево').click();
  const confirmation = page.getByRole('dialog', { name: 'Переместить страницу 3 на позицию 2?' });
  await expect.element(confirmation.getByText('Гром', { exact: true })).toBeVisible();
  await confirmation.getByRole('button', { name: 'Переместить страницу', exact: true }).click();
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

test('a resized effect window keeps its commands and range draft available', async () => {
  const name = 'Длинное название: вибрация при возвращении с изолированного предпросмотра в произведение';
  const geometryKey = 'activeBook-editor:effectsPanelGeometry';
  const savedGeometry = JSON.stringify({
    x: 700,
    y: 205,
    width: 340,
    height: 680,
  });

  localStorage.setItem(geometryKey, savedGeometry);

  try {
    await openBook(structureBook([
      'a',
      'b',
      'c',
    ], [scopeEffect(['a'], name)]));
    await dialog().getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await dialog().getByText(/^Область действия —/).click();
    await range().fill('1-3');
    await button('Открыть стенд').click();
    await page.viewport(800, 600);

    const element = dialog().element();
    const toolbar = document.querySelector('[data-editor-toolbar]')!;
    const toolbarBottom = toolbar.getBoundingClientRect().bottom;
    const rect = element.getBoundingClientRect();
    const header = dialog().getByRole('heading', { name, exact: true }).element();
    const pageButton = button('Вернуться к странице').element();
    const scrollBody = element.querySelector<HTMLElement>('[data-effects-panel-body]');

    if (!scrollBody) {
      throw new Error('Прокручиваемая область окна эффектов не найдена');
    }

    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
    expect(rect.top).toBeGreaterThanOrEqual(toolbarBottom);
    expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(header).toHaveAttribute('title', name);
    expect(header.getBoundingClientRect().bottom).toBeLessThan(pageButton.getBoundingClientRect().top);
    expect(scrollBody.scrollHeight).toBeGreaterThan(scrollBody.clientHeight);

    await button('Вернуться к странице').click();
    await expect.element(range()).toHaveValue('1-3');
    await button('Свернуть окно').click();
    await expect.element(range()).not.toBeInTheDocument();
    await button('Развернуть окно').click();
    await expect.element(range()).toHaveValue('1-3');
    await page.viewport(1280, 900);

    await expect.poll(() => element.getBoundingClientRect().height).toBe(680);
    expect(localStorage.getItem(geometryKey)).toBe(savedGeometry);
  } finally {
    localStorage.removeItem(geometryKey);
  }
});

test('nested Escape, stand navigation and closing maintain focus ownership', async () => {
  const effect = scopeEffect(['a'], 'Ритм');

  await openBook(structureBook([
    'a',
    'b',
    'c',
  ], [effect]));
  const catalogHeading = dialog().getByRole('heading', { name: 'Каталог эффектов' });
  const create = button('Создать эффект в корне');

  await expect.element(catalogHeading).toHaveFocus();
  (create.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(button('Звук')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(create).toHaveFocus();
  await expect.element(dialog()).toBeVisible();

  const row = dialog().getByRole('button', { name: /^Ритм / });

  (row.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(dialog().getByRole('heading', { name: 'Ритм' })).toHaveFocus();
  const stand = button('Открыть стенд');

  (stand.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  const returnToPage = button('Вернуться к странице');
  await expect.element(returnToPage).toBeVisible();
  returnToPage.element().focus();
  await userEvent.keyboard('{Enter}');
  const effectHeading = dialog().getByRole('heading', { name: 'Ритм' });

  await expect.element(effectHeading).toHaveFocus();
  await expect.element(stand).toBeVisible();
  stand.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(returnToPage).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(effectHeading).toHaveFocus();
  await expect.element(stand).toBeVisible();

  await button('Свернуть окно').click();
  await expect.element(button('Развернуть окно')).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(button('Свернуть окно')).toHaveFocus();

  const remove = button('Удалить эффект');

  (remove.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(catalogHeading).toHaveFocus();
  await expect.element(row).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog()).not.toBeInTheDocument();
  await expect.element(button('Эффекты страницы')).toHaveFocus();
});

test('changing page outside the effects window leaves focus on the page strip', async () => {
  const effect = scopeEffect(['a'], 'Только первая');

  await openBook(structureBook([
    'a',
    'b',
    'c',
  ], [effect]));
  await dialog().getByRole('button', { name: /^Только первая / }).click();
  const first = button('Страница 1');

  (first.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(button('Страница 2')).toHaveFocus();
  await expect.element(dialog().getByRole('heading', { name: 'Каталог эффектов' })).toBeVisible();
});

const scopeWithoutFolder = ({ folderId: _folder, ...effect }: ReturnType<typeof scopeEffect> & {
  folderId: string
}) => {
  return effect;
};
