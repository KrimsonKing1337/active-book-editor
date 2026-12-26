import { StrictMode } from 'react';

import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { AuthoredEffect, AuthoredVisualEffect } from '@active-book/types';

import { type BookDocument, readBookDocument } from '@active-book/book-builder/book';
import { compileBookDocument } from '@active-book/book-builder/bookPreparation';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import { historyShortcut } from '@root/tests/editor-effects/controls';

import { LocalProjectStorage } from '@project/storage';

import { EditorScreen } from '../EditorScreen';
import { structureBook } from '../book/tests/structureFixture';
import { workspaceEditor } from '../components/EditorWorkspace/tests/utils';
import { createFrameEffect } from '../components/PageEffects/utils';
import { draftToEffect } from '../components/PageEffects/context/drafts';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

const button = (name: string) => page.getByRole('button', { name, exact: true });
const settings = () => page.getByRole('dialog', { name: 'Эффекты страницы' });
const editorText = () => page.getByRole('textbox', { name: 'Текст страницы', exact: true });
const sample = () => page.getByRole('article', { name: 'Тестовый текст для предпросмотра' });
const surface = (id: string) => document.querySelector(`[data-visual-surface="${id}"]`);
const visibleSurfaces = () => Array.from(document.querySelectorAll<HTMLElement>('[data-visual-surface]'))
  .map(({ dataset }) => dataset.visualSurface)
  .filter((id) => id && !id.startsWith('vibration-preview-') && !id.startsWith('flashlight-frame-'));

const background = (name: string, pageIds: string[]): AuthoredVisualEffect => ({
  id: crypto.randomUUID(),
  name,
  kind: 'visual',
  pageIds,
  options: {
    definitionId: 'builtin.background',
    params: { kind: 'background', style: { backgroundColor: '#133049' } },
    placement: { region: 'storyViewport' },
    depth: { plane: 'background' },
  },
});

const readCommittedBook = async () => {
  try {
    return await project.readDocument();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotReadableError') {
      return undefined;
    }

    throw error;
  }
};

const save = async () => {
  await button('Сохранить').click();
  await expect.element(button('Сохранить')).toBeEnabled();
  await expect.element(page.getByText('Сохранено', { exact: true })).toHaveAttribute('aria-hidden', 'false');

  let result: BookDocument | undefined;

  await expect.poll(async () => {
    result = await readCommittedBook();

    return result;
  }).toBeDefined();

  return result!;
};

const showAll = async () => {
  await button('Эффекты страницы').click();
  await settings().getByRole('checkbox', { name: 'Все эффекты книги' }).click();
};

const dialogEffect = (name: string) => settings().getByRole('button', { name: new RegExp(`^${name} `) });

const choose = async (name: string) => {
  const search = settings().getByRole('searchbox', { name: 'Поиск эффектов' });
  await search.fill(name);
  await dialogEffect(name).click();
};

const center = (name: string) => settings().getByRole('button', { name, exact: true });

beforeEach(async () => {
  await page.viewport(1280, 900);
  project = await createProject({ empty: true });
  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );
  await expect.element(button('Открыть проект')).toBeEnabled();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

const openStand = async (effectName: string) => {
  await choose(effectName);
  await center('Открыть стенд').click();
  await expect.element(sample()).toBeVisible();
};

test('preview keeps the author document and history, saving only the original book', async () => {
  const current = background('Обычный фон', ['a']);
  const isolated = background('Фон без страниц', []);
  const book = structureBook(['a'], [current, isolated]);

  await writeBookFixture(project.directory, book);
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent('a');
  await editorText().click();
  await userEvent.keyboard('{Control>}End{/Control}X');
  await expect.element(editorText()).toHaveTextContent('aX');
  const authoredPage = { ...book.pages[0], document: workspaceEditor().getJSON() };

  await showAll();
  await dialogEffect('Фон без страниц').click();
  await center('Открыть стенд').click();
  await expect.poll(() => surface(isolated.id)).not.toBeNull();
  const instance = surface(isolated.id);
  const name = settings().getByRole('textbox', { name: /^Название эффекта/ });
  await name.fill('Новый цвет');

  let committed: BookDocument | undefined;
  await expect.poll(async () => {
    committed = await readCommittedBook();

    return committed?.effects[1]?.name;
  }, { timeout: 8000 }).toBe('Новый цвет');
  const onStand = committed!;
  expect(surface(isolated.id)).toBe(instance);
  expect(onStand.effects[1]).toMatchObject({ id: isolated.id, pageIds: [] });
  expect(onStand.pages).toEqual([authoredPage]);
  expect(JSON.stringify(compileBookDocument(onStand))).not.toContain('Стенд эффекта');

  await button('Вернуться к странице').click();
  await expect.element(editorText()).toHaveTextContent('aX');
  await expect.poll(() => visibleSurfaces()).toEqual([current.id]);
  await expect.element(name).toHaveValue('Новый цвет');
  await historyShortcut('undo');
  await expect.element(editorText()).not.toHaveTextContent('aX');
  await historyShortcut('redo');
  await expect.element(editorText()).toHaveTextContent('aX');
});

test('saving a collapsed and restored stand preserves the original composition', async () => {
  const current = background('Обычный фон', ['a']);
  const isolated = background('Фон без страниц', []);
  const folder = { id: crypto.randomUUID(), name: 'Цвет' };
  const book = {
    ...structureBook(['a'], [current, { ...isolated, folderId: folder.id }]),
    effectFolders: [folder],
  };

  await writeBookFixture(project.directory, book);
  const before = await project.readDocument();
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent('a');
  await showAll();
  await button('Цвет').click();
  await openStand('Фон без страниц');
  await center('Свернуть окно').click();
  await expect.element(sample()).toBeVisible();
  await center('Развернуть окно').click();
  await expect.element(editorText()).not.toBeInTheDocument();
  await expect.poll(() => visibleSurfaces()).toEqual([isolated.id]);
  expect(document.querySelector('#story-shell')?.getAttribute('data-page-id')).toBe('a');

  const unload = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(false);
  expect(await save()).toEqual(before);

  await center('Вернуться к странице').click();
  await center('К каталогу').click();
  await expect.element(settings().getByRole('searchbox')).toHaveValue('Фон без страниц');
  await settings().getByRole('searchbox').fill('');
  await expect.element(button('Цвет')).toHaveAttribute('aria-expanded', 'true');
});

test('direct page navigation exits the stand opened for another page', async () => {
  const other = background('Фон другой страницы', ['b']);

  await writeBookFixture(project.directory, structureBook(['a', 'b'], [other]));
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent('a');
  await showAll();
  await choose('Фон другой страницы');
  await center('Открыть стенд').click();
  await expect.poll(() => surface(other.id)).not.toBeNull();
  await button('Страница 2').click();
  await expect.element(sample()).not.toBeInTheDocument();
  await expect.element(editorText()).toHaveTextContent('b');
});

const put = async (directory: FileSystemDirectoryHandle, entry: {
  path: string;
  data: Blob | string
}) => {
  const segments = entry.path.split('/');
  const name = segments.pop()!;
  let parent = directory;

  for (const segment of segments) {
    parent = await parent.getDirectoryHandle(segment, { create: true });
  }

  const handle = await parent.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(entry.data);
  await writable.close();
};

const openVisualFixture = async () => {
  const { default: fixture } = await import('@root/tests/fixtures/multipage-book/book.json');
  const { default: metadata } = await import('@root/tests/fixtures/multipage-book/package.json');
  const urls = await Promise.all([
    import('@root/tests/fixtures/multipage-book/dependencies/fixture-parts.tgz?url'),
    import('@root/tests/fixtures/multipage-book/assets/tone.wav?url'),
    import('@root/tests/fixtures/multipage-book/assets/movie.webm?url'),
    import('@root/tests/fixtures/multipage-book/assets/range-pattern.svg?url'),
  ]);
  const paths = [
    'dependencies/fixture-parts.tgz',
    'assets/tone.wav',
    'assets/movie.webm',
    'assets/range-pattern.svg',
  ];

  await Promise.all(urls.map(async ({ default: url }, index) => {
    const response = await fetch(url);
    const data = await response.blob();

    await put(project.directory, { path: paths[index], data });
  }));
  await put(project.directory, { path: 'package.json', data: JSON.stringify(metadata) });
  const author = readBookDocument(fixture);
  const frame = createFrameEffect('text');
  author.effects.push(draftToEffect({
    ...frame,
    name: 'Пробный текст рамки',
    pageIds: [],
  }));
  await writeBookFixture(project.directory, author);
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent('Альфа');

  return author;
};

test('uses real visual presets and TGZ playback with isolated registrations and preserved canvas', async () => {
  const author = await openVisualFixture();
  const id = (name: string) => author.effects.find((effect) => effect.name === name)!.id;
  const nativeId = id('TGZ range');
  await expect.poll(() => surface(nativeId)).not.toBeNull();
  const originalNode = surface(nativeId);
  const canvas = document.querySelector('[data-story-region="storyViewport"]');

  await showAll();
  await choose('TGZ range');
  await center('Открыть стенд').click();
  await expect.poll(() => surface(nativeId)).not.toBeNull();
  expect(surface(nativeId)).not.toBe(originalNode);
  expect(visibleSurfaces()).toEqual([nativeId]);
  expect(document.querySelector('[data-story-region="storyViewport"]')).toBe(canvas);
  const nativeOutput = page.getByTestId('native-visual');
  await expect.element(nativeOutput).toHaveTextContent('0');
  await center('Старт').click();
  await expect.element(nativeOutput).toHaveTextContent('1');
  await center('Пауза').click();
  await expect.element(nativeOutput).toHaveTextContent('1');
  await center('Стоп').click();
  await expect.element(nativeOutput).toHaveTextContent('0');

  await page.viewport(1024, 780);
  await expect.poll(() => surface(nativeId)).not.toBeNull();
  await button('Вернуться к странице').click();
  await expect.element(editorText()).toHaveTextContent('Альфа');
  await expect.poll(() => surface(id('Range image'))).not.toBeNull();
  const restored = surface(nativeId);
  await center('Открыть стенд').click();
  await expect.poll(() => surface(nativeId)).not.toBe(restored);
  await expect.element(nativeOutput).toHaveTextContent('0');
  await button('Вернуться к странице').click();

  for (const name of [
    'Range image',
    'Range video',
    'Range pulse',
    'Пробный текст рамки',
    'Кастомный эффект',
  ]) {
    await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();
    await choose(name);
    await center('Открыть стенд').click();
    await expect.poll(() => surface(id(name))).not.toBeNull();
    expect(visibleSurfaces()).toEqual([id(name)]);
    await button('Вернуться к странице').click();
  }

  await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();
  await choose('Неназначенный эффект');
  await center('Открыть стенд').click();
  await expect.element(page.getByText(/Не загружено определение эффекта: custom.frame/)).toBeVisible();
  expect(visibleSurfaces()).toEqual([]);
  await center('Закрыть').click();
  await expect.element(sample()).not.toBeInTheDocument();
}, 60_000);

test('audio and hardware previews start on request and unload on return', async () => {
  const { default: tone } = await import('@root/tests/fixtures/multipage-book/assets/tone.wav?url');
  const audio: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'audio',
    name: 'Пробный звук',
    pageIds: ['b'],
    options: {
      src: 'assets/tone.wav',
      autoPlay: 'onPageEnter',
      loop: true,
    },
  };
  const vibration: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'vibration',
    name: 'Пробная вибрация',
    pageIds: [],
    options: { duration: 2000, autoPlay: 'onRangeEnter' },
  };
  const flashlight: AuthoredEffect = {
    id: crypto.randomUUID(),
    kind: 'flashlight',
    name: 'Пробный фонарик',
    pageIds: [],
    options: {
      duration: 2000,
      withFrameShadow: true,
      autoPlay: 'onPageEnter',
    },
  };
  vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(() => new Promise(() => {}));

  const media = await fetch(tone);
  await put(project.directory, { path: 'assets/tone.wav', data: await media.blob() });
  await writeBookFixture(project.directory, structureBook(['a', 'b'], [
    audio,
    vibration,
    flashlight,
  ]));
  await button('Открыть проект').click();
  await expect.element(editorText()).toBeVisible();

  await showAll();
  await choose(audio.name);
  await expect.element(center('Прослушать')).toBeEnabled();
  await center('Открыть стенд').click();
  await expect.element(sample()).toBeVisible();
  await expect.element(center('Прослушать')).toBeEnabled();
  await center('Прослушать').click();
  await expect.element(center('Остановить')).toBeVisible();
  await button('Вернуться к странице').click();
  await expect.element(center('Прослушать')).toBeEnabled();

  await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();
  await choose(vibration.name);
  await center('Открыть стенд').click();
  const feedback = () => document.querySelector('[data-effect-id^="vibration-preview-"] [style*="box-shadow"]');
  await expect.element(sample()).toBeVisible();
  expect(feedback()).toBeNull();
  await center('Проверить вибрацию').click();
  await expect.poll(feedback).not.toBeNull();
  await center('Стоп').click();
  await expect.poll(feedback).toBeNull();
  await center('Проверить вибрацию').click();
  await button('Вернуться к странице').click();
  await expect.poll(feedback).toBeNull();

  await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();
  await choose(flashlight.name);
  await center('Открыть стенд').click();
  const torch = () => document.querySelector('[data-effect-id^="flashlight-frame-"] [style*="box-shadow"]');
  await expect.element(sample()).toBeVisible();
  expect(torch()).toBeNull();
  await center('Проверить вспышку').click();
  await expect.poll(torch).not.toBeNull();
  await button('Вернуться к странице').click();
  await expect.poll(torch).toBeNull();
});

test('missing selection and missing local file are distinguishable in the stand', async () => {
  const template = background('Заготовка', []);
  const image = (name: string, src: string): AuthoredVisualEffect => ({
    ...template,
    id: crypto.randomUUID(),
    name,
    options: {
      ...template.options,
      params: { kind: 'image', image: { id: crypto.randomUUID(), src } },
    },
  });
  const unselected = image('Без файла', '');
  const unavailable = image('Недоступный файл', 'assets/missing.jpg');
  await writeBookFixture(project.directory, structureBook(['a'], [unselected, unavailable]));
  await button('Открыть проект').click();
  await expect.element(editorText()).toBeVisible();
  await showAll();
  await choose(unselected.name);
  await center('Открыть стенд').click();
  await expect.element(page.getByRole('main').getByText('Ассет не выбран', { exact: true })).toBeVisible();
  expect(visibleSurfaces()).toEqual([]);
  await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();

  await choose(unavailable.name);
  await center('Открыть стенд').click();
  await expect.element(page.getByRole('main').getByText(/assets\/missing.jpg недоступен/)).toBeVisible();
  expect(visibleSurfaces()).toEqual([]);
  await center('Удалить эффект').click();
  await expect.element(sample()).not.toBeInTheDocument();
  await expect.element(settings().getByRole('searchbox')).toBeVisible();
  expect((await save()).effects.map(({ id }) => id)).toEqual([unselected.id]);
});

test('after closing a loading preview, only the new import can write and update its indicator', async () => {
  const withImage = (name: string): AuthoredVisualEffect => {
    const source = background(name, []);

    return {
      ...source,
      options: {
        ...source.options,
        params: { kind: 'image', image: { id: crypto.randomUUID(), src: '' } },
      },
    };
  };
  const first = withImage('Первый импорт');
  const second = withImage('Второй импорт');
  const pending: Array<(path: string) => void> = [];
  vi.spyOn(LocalProjectStorage.prototype, 'importAssetFile').mockImplementation(() => new Promise((resolve) => {
    pending.push(resolve);
  }));
  const pickImage = async () => new File(['picture'], 'picture.png', { type: 'image/png' });

  vi.stubGlobal('showOpenFilePicker', async () => [{ getFile: pickImage }]);

  await writeBookFixture(project.directory, structureBook(['a'], [first, second]));
  await button('Открыть проект').click();
  await expect.element(editorText()).toBeVisible();
  await showAll();

  const startImport = async (name: string) => {
    await choose(name);
    await center('Открыть стенд').click();
    await expect.element(sample()).toBeVisible();
    await center('Выбрать файл').click();
    await expect.element(settings().getByRole('status').getByText(/Загружаем изображение/)).toBeVisible();
  };

  await startImport(first.name);
  await button('Вернуться к странице').click();
  await settings().getByRole('button', { name: 'К каталогу', exact: true }).click();
  await startImport(second.name);
  expect(pending).toHaveLength(2);

  pending[0]('assets/stale.png');
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  await expect.element(settings().getByText(/Загружаем изображение/)).toBeVisible();
  pending[1]('assets/current.png');
  const path = settings().getByRole('textbox', { name: 'Путь к изображению' });

  await expect.element(path).toHaveValue('assets/current.png');
  const saved = await save();
  expect(saved.effects[0]).toEqual(first);
  expect(saved.effects[1]).toMatchObject({
    id: second.id,
    options: { params: { image: { src: 'assets/current.png' } } },
  });

  const otherDirectory = await project.directory.getDirectoryHandle('replacement', { create: true });
  await writeBookFixture(otherDirectory, structureBook(['new project']));
  project.pickDirectory.mockResolvedValueOnce(otherDirectory);
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent('new project');
  await expect.element(sample()).not.toBeInTheDocument();
  await expect.element(settings()).not.toBeInTheDocument();
});
