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

import { store } from '@active-book/core/store';

import {
  createProject,
  savedPageEffects,
  writeBookFixture,
} from '@root/tests/editor-effects/project';
import {
  addEffect,
  configureShadow,
  historyShortcut,
  selectEffect,
  setColor,
} from '@root/tests/editor-effects/controls';

import { LocalProjectStorage } from '@project/storage';

import { EditorScreen } from '../EditorScreen';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

type WriteParams = {
  directory: FileSystemDirectoryHandle;
  name: string;
  data: string | Blob;
};

const selectPage = async (number: number) => {
  await page.getByRole('button', {
    name: `Страница ${number}`,
    exact: true,
  }).click();
  await expect.element(page.getByRole('button', {
    name: `Страница ${number}`,
    exact: true,
  }))
    .toHaveAttribute('aria-current', 'page');
};
const confirmPageChange = async ({ title, action }: {
  title: string;
  action: string
}) => {
  await page.getByRole('dialog', { name: title }).getByRole('button', { name: action, exact: true }).click();
};
const editorText = () => page.getByRole('textbox', {
  name: 'Текст страницы',
  exact: true,
});
const typeText = async (text: string) => {
  await editorText().click();
  await userEvent.keyboard(text);
  await expect.element(editorText()).toHaveTextContent(text);
};
const saveBook = async () => {
  await page.getByRole('button', {
    name: 'Сохранить',
    exact: true,
  }).click();
  await expect.element(page.getByRole('button', {
    name: 'Сохранить',
    exact: true,
  })).toBeEnabled();
  await expect.element(page.getByText('Сохранено', { exact: true })).toBeVisible();

  return project.readDocument();
};

beforeEach(async () => {
  await page.viewport(1280, 900);
  project = await createProject({ empty: true });
  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );
  await expect.element(page.getByRole('button', {
    name: 'Сохранить',
    exact: true,
  })).toBeEnabled();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

test('edits, reorders, saves and reopens three independent pages with isolated history', async () => {
  await page.getByRole('button', { name: 'Страница 1 — действия', exact: true }).click();
  await expect.element(page.getByRole('button', {
    name: 'Удалить текущую страницу',
    exact: true,
  })).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  await typeText('Первая история');
  await saveBook();
  const firstBook = await project.readDocument();
  const firstId = firstBook.pages[0].id;
  const root = document.querySelector('[data-story-region="story"]');
  await page.getByRole('button', {
    name: 'Добавить страницу',
    exact: true,
  }).click();
  const unload = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  await expect.poll(async () => {
    try {
      return (await project.readDocument()).pages.length;
    } catch {
      return 0;
    }
  }, { timeout: 5000 }).toBe(2);

  await expect.element(editorText()).not.toHaveTextContent('Первая история');
  await typeText('Вторая история');
  await page.getByRole('button', {
    name: 'Добавить страницу',
    exact: true,
  }).click();
  await typeText('Третья история');
  await expect.element(page.getByText('3 из 3', { exact: true })).toBeVisible();
  expect(document.querySelector('[data-story-region="story"]')).toBe(root);
  const pageButtons = document.querySelectorAll<HTMLButtonElement>(
    'nav[aria-label="Страницы книги"] li > button:first-child',
  );
  for (const index of [
    1,
    0,
    2,
    1,
    2,
    0,
  ]) {
    pageButtons[index].click();
  }
  await selectPage(1);
  await expect.element(editorText()).toHaveTextContent('Первая история');
  await historyShortcut('undo');
  await expect.element(editorText()).toHaveTextContent('Первая история');
  await selectPage(2);
  await expect.element(editorText()).toHaveTextContent('Вторая история');
  await typeText(' дополнение');
  await historyShortcut('undo');
  await expect.element(editorText()).toHaveTextContent('Вторая история');
  await selectPage(3);
  await historyShortcut('redo');
  await expect.element(editorText()).toHaveTextContent('Третья история');
  const beforeMove = await saveBook();
  await page.getByRole('button', {
    name: 'Переместить страницу 3 влево',
    exact: true,
  }).click();
  await expect.element(page.getByRole('button', {
    name: 'Страница 2',
    exact: true,
  }))
    .toHaveAttribute('aria-current', 'page');
  const moved = await saveBook();
  expect(moved.pages.map((cur) => cur.id)).toEqual([
    firstId,
    beforeMove.pages[2].id,
    beforeMove.pages[1].id,
  ]);
  expect(moved.pages[1]).toEqual(beforeMove.pages[2]);
  await page.getByRole('button', { name: 'Страница 2 — действия', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить текущую страницу', exact: true }).click();
  await confirmPageChange({ title: 'Удалить страницу 2?', action: 'Удалить страницу' });
  await expect.element(editorText()).toHaveTextContent('Вторая история');
  const deleted = await saveBook();
  expect(deleted.pages.map((cur) => cur.id)).toEqual([firstId, beforeMove.pages[1].id]);
  cleanup();
  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );
  await expect.element(page.getByRole('button', {
    name: 'Страница 2',
    exact: true,
  })).toBeVisible();
  await expect.element(editorText()).toHaveTextContent('Первая история');
  await selectPage(2);
  await expect.element(editorText()).toHaveTextContent('Вторая история');
  await selectPage(1);
  await page.getByRole('button', { name: 'Страница 1 — действия', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить текущую страницу', exact: true }).click();
  await confirmPageChange({ title: 'Удалить страницу 1?', action: 'Удалить страницу' });
  await page.getByRole('button', { name: 'Страница 1 — действия', exact: true }).click();
  await expect.element(page.getByRole('button', {
    name: 'Удалить текущую страницу',
    exact: true,
  })).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByText('1 из 1', { exact: true })).toBeVisible();
}, 60_000);

test('restoring a saved book does not mark the project dirty', async () => {
  await typeText('Сохранённая история');
  await saveBook();

  cleanup();

  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );

  await expect.element(editorText()).toHaveTextContent('Сохранённая история');
  await expect.element(page.getByText('Последний проект открыт', { exact: true })).toBeVisible();

  const unload = new Event('beforeunload', { cancelable: true });

  window.dispatchEvent(unload);

  expect(unload.defaultPrevented).toBe(false);
});

test('page effects keep their settings and pending autosaves cannot overwrite later pages', async () => {
  await typeText('Красная страница');
  await saveBook();
  await addEffect('Frame');
  await configureShadow();
  await setColor('#ff0000ff');
  const firstEffects = await project.save();
  await page.getByRole('button', {
    name: 'Добавить страницу',
    exact: true,
  }).click();
  await typeText('Синяя страница');
  await addEffect('Frame');
  await configureShadow();
  await setColor('#0000ffff');
  const secondEffects = await project.save();
  const saved = await project.readDocument();
  expect(savedPageEffects(saved, saved.pages[0].id).frame).toEqual(firstEffects.frame);
  const secondId = saved.pages[1].id;
  expect(savedPageEffects(saved, saved.pages[0].id).frame?.[0].options.shadow?.style?.color).toBe('#ff0000ff');
  expect(savedPageEffects(saved, saved.pages[1].id).frame?.[0].options.shadow?.style?.color).toBe('#0000ffff');
  expect(savedPageEffects(saved, saved.pages[1].id).frame?.[0].id).not.toBe(firstEffects.frame?.[0].id);
  await selectPage(1);
  const frameId = firstEffects.frame?.[0].id;
  await expect.poll(() => document.querySelector(`[data-effect-id="${frameId}"]`)).not.toBeNull();
  await selectPage(2);
  await expect.poll(() => document.querySelector(`[data-effect-id="${frameId}"]`)).toBeNull();
  expect(secondEffects).toEqual(firstEffects); // helper reads page 1, which must remain unchanged
  const write = LocalProjectStorage.prototype.writeBook;
  let releaseFirstWrite!: () => void;
  const firstWriteGate = new Promise<void>((resolve) => {
    releaseFirstWrite = resolve;
  });
  const writeSpy = vi.spyOn(LocalProjectStorage.prototype, 'writeBook').mockImplementationOnce(async function (
    this: LocalProjectStorage,
    book,
  ) {
    await firstWriteGate;
    await write.call(this, book);
  });

  try {
    await typeText(' автосохранение');
    await expect.poll(() => writeSpy.mock.calls.length, { timeout: 5000 }).toBe(1);
    await selectPage(1);
    await typeText(' финальная версия');
    await userEvent.keyboard('{Control>}s{/Control}');

    await expect.element(page.getByRole('button', { name: 'Подождите...', exact: true })).toBeDisabled();
    expect(writeSpy, 'Manual save must wait for the pending autosave').toHaveBeenCalledTimes(1);
    releaseFirstWrite();

    await expect.element(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeEnabled();
    await expect.element(page.getByText('Сохранено', { exact: true })).toBeVisible();
    expect(writeSpy.mock.calls.length).toBeGreaterThan(1);
    const result = await project.readDocument();
    expect(result.pages[1].id).toBe(secondId);
    expect(JSON.stringify(result.pages[1].document)).toContain('автосохранение');
    expect(JSON.stringify(result.pages[0].document)).toContain('финальная версия');
  } finally {
    releaseFirstWrite();
    await writeSpy.mock.results[0]?.value;
  }
}, 60_000);

test('opens a complete book with page content and a real custom TGZ, preserving effect membership', async () => {
  const { default: fixture } = await import('@root/tests/fixtures/multipage-book/book.json');
  const { default: packageMeta } = await import('@root/tests/fixtures/multipage-book/package.json');
  const { default: archiveUrl } = await import(
    '@root/tests/fixtures/multipage-book/dependencies/fixture-parts.tgz?url'
  );
  const { default: soundUrl } = await import('@root/tests/fixtures/multipage-book/assets/tone.wav?url');

  const write = async ({
    directory,
    name,
    data,
  }: WriteParams) => {
    const handle = await directory.getFileHandle(name, { create: true });
    const stream = await handle.createWritable();
    await stream.write(data);
    await stream.close();
  };
  const bookWithRanges = fixture;
  await write({
    directory: project.directory,
    name: 'book.json',
    data: JSON.stringify(bookWithRanges),
  });
  await write({
    directory: project.directory,
    name: 'package.json',
    data: JSON.stringify(packageMeta),
  });
  const dependencies = await project.directory.getDirectoryHandle('dependencies', { create: true });
  const assets = await project.directory.getDirectoryHandle('assets', { create: true });
  await write({
    directory: dependencies,
    name: 'fixture-parts.tgz',
    data: await (await fetch(archiveUrl)).blob(),
  });
  await write({
    directory: assets,
    name: 'tone.wav',
    data: await (await fetch(soundUrl)).blob(),
  });
  const { default: movieUrl } = await import('@root/tests/fixtures/multipage-book/assets/movie.webm?url');
  const { default: imageUrl } = await import('@root/tests/fixtures/multipage-book/assets/range-pattern.svg?url');
  await write({
    directory: assets,
    name: 'movie.webm',
    data: await (await fetch(movieUrl)).blob(),
  });
  await write({
    directory: assets,
    name: 'range-pattern.svg',
    data: await (await fetch(imageUrl)).blob(),
  });
  let finishModule = () => {};
  const moduleGate = new Promise<void>((resolve) => {
    finishModule = resolve;
  });
  let markModuleStarted = () => {};
  const moduleStarted = new Promise<void>((resolve) => {
    markModuleStarted = resolve;
  });
  vi.stubGlobal('__fixtureLibraryGate', {
    then(resolve: () => void) {
      markModuleStarted();
      void moduleGate.then(resolve);
    },
  });

  const insertMenu = page.getByRole('button', { name: 'Вставить', exact: true });
  const insertBadge = page.getByRole('button', { name: 'Добавить Тестовая вставка', exact: true });

  try {
    await page.getByRole('button', { name: 'Открыть проект', exact: true }).click();
    await expect.element(editorText()).toHaveTextContent('Альфа: первая страница');
    await expect.element(page.getByText('Проект открыт', { exact: true })).toBeVisible();
    await moduleStarted;
    await insertMenu.click();
    await expect.element(insertBadge).not.toBeInTheDocument();
    await expect.element(page.getByTestId('custom-badge')).not.toBeInTheDocument();
  } finally {
    finishModule();
  }

  await expect.element(insertBadge).toBeEnabled();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByTestId('custom-badge')).toHaveAttribute('data-audio-alpha', 'true');
  await selectEffect('Звук');
  const settings = page.getByRole('dialog', { name: 'Эффекты страницы' });
  const autoPlay = settings.getByRole('combobox', { name: 'Автозапуск' });
  await expect.element(autoPlay).toHaveValue('never');
  await autoPlay.selectOptions('onRangeEnter');
  await expect.element(autoPlay).toHaveValue('onRangeEnter');
  await autoPlay.selectOptions('onPageEnter');
  await expect.element(autoPlay).toHaveValue('onPageEnter');
  const audition = settings.getByRole('button', { name: 'Прослушать', exact: true });
  await expect.element(audition).toBeEnabled();
  await settings.getByRole('checkbox', { name: 'Зациклить только предпрослушивание' }).click();
  await audition.click();
  const stop = settings.getByRole('button', { name: 'Остановить', exact: true });
  await expect.element(stop).toBeEnabled();
  await stop.click();
  await expect.element(audition).toBeEnabled();
  await settings.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByTestId('custom-badge').click();
  await expect.element(page.getByTestId('custom-badge')).toHaveTextContent('Кастомная вставка: 1');
  await selectPage(2);
  await expect.element(editorText()).toHaveTextContent('Бета: вторая страница');
  await expect.element(page.getByTestId('custom-badge')).toHaveTextContent('Кастомная вставка: 0');
  await expect.element(page.getByTestId('custom-badge')).toHaveAttribute('data-audio-alpha', 'false');
  await expect.element(page.getByTestId('custom-badge')).toHaveAttribute('data-audio-beta', 'true');
  expect(document.querySelector('[data-effect-id="2bc6bc04-e035-5dfa-8f9e-ef2bf5246580"]')).toBeNull();
  const betaBackground = '[data-effect-id="a93ceb35-ccaa-51c0-abb6-dd28e2b87ca4"]';
  await expect.poll(() => document.querySelector(betaBackground)).not.toBeNull();
  await selectPage(3);
  await expect.element(editorText()).toHaveTextContent('Гамма: третья страница');
  await expect.poll(() => document.querySelector('[data-testid="custom-effect"]')).not.toBeNull();
  await expect.element(page.getByTestId('custom-badge')).toHaveAttribute('data-audio-beta', 'false');
  const beforeMove = await saveBook();
  const audio = beforeMove.effects
    .filter((effect) => effect.kind === 'audio')
    .filter((effect) => effect.options.src);
  expect(audio.map(({ id, options }) => [id, options.autoPlay])).toEqual([
    ['8ba7dbdc-aee4-52c5-bda4-b51417b35074', 'onPageEnter'],
    ['89761dc2-d9e4-504c-b376-360f342963ad', 'never'],
  ]);
  await page.getByRole('button', {
    name: 'Переместить страницу 3 влево',
    exact: true,
  }).click();
  await confirmPageChange({ title: 'Переместить страницу 3 на позицию 2?', action: 'Переместить страницу' });
  const saved = await saveBook();
  expect(saved.pages.map((cur) => cur.id)).toEqual([
    'stable-alpha',
    'stable-gamma',
    'stable-beta',
  ]);
  expect(saved.effects).toEqual(beforeMove.effects);
  const [gammaParagraph, ...gammaBlocks] = fixture.pages[2].document.content;
  expect(saved.pages[1].document.content).toEqual([
    { ...gammaParagraph, attrs: { textAlign: null } },
    ...gammaBlocks,
  ]);
  expect(saved.pages[1]).toEqual(beforeMove.pages[2]);
}, 60_000);

test('new project replaces the book with one fresh author page', async () => {
  await typeText('Несохранённая история');
  const previous = document.querySelector('nav[aria-label="Страницы книги"] li')?.getAttribute('data-page-id');
  await page.getByRole('button', {
    name: 'Новый проект',
    exact: true,
  }).click();
  expect(window.confirm).toHaveBeenCalled();
  await expect.element(editorText()).not.toHaveTextContent('Несохранённая история');
  await page.getByRole('button', { name: 'Страница 1 — действия', exact: true }).click();
  await expect.element(page.getByRole('button', {
    name: 'Удалить текущую страницу',
    exact: true,
  })).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  const next = await saveBook();
  expect(next.pages).toHaveLength(1);
  expect(next.pages[0].id).not.toBe(previous);
  expect(next.type).toBe('book');
});

test('switching projects during a real TGZ import disposes resources and isolates definitions', async () => {
  const { default: fixture } = await import('@root/tests/fixtures/multipage-book/book.json');
  const { default: packageMeta } = await import('@root/tests/fixtures/multipage-book/package.json');
  const { default: archiveUrl } = await import(
    '@root/tests/fixtures/multipage-book/dependencies/fixture-parts.tgz?url'
  );
  const write = async ({
    directory,
    name,
    data,
  }: WriteParams) => {
    const file = await directory.getFileHandle(name, { create: true });
    const stream = await file.createWritable();
    await stream.write(data);
    await stream.close();
  };
  await write({
    directory: project.directory,
    name: 'book.json',
    data: JSON.stringify(fixture),
  });
  await write({
    directory: project.directory,
    name: 'package.json',
    data: JSON.stringify(packageMeta),
  });
  const dependencies = await project.directory.getDirectoryHandle('dependencies', { create: true });
  await write({
    directory: dependencies,
    name: 'fixture-parts.tgz',
    data: await (await fetch(archiveUrl)).blob(),
  });
  let finishImport: () => void = () => {};
  vi.stubGlobal('__fixtureLibraryGate', new Promise<void>((resolve) => {
    finishImport = resolve;
  }));
  const createUrl = vi.spyOn(URL, 'createObjectURL');
  const revokeUrl = vi.spyOn(URL, 'revokeObjectURL');
  await page.getByRole('button', {
    name: 'Открыть проект',
    exact: true,
  }).click();
  await expect.element(editorText()).toHaveTextContent('Альфа: первая страница');
  await expect.poll(() => createUrl.mock.results.length).toBeGreaterThan(0);
  const oldRoot = document.querySelector('[data-story-region="story"]');
  const oldUrls = createUrl.mock.results.map((cur) => cur.value);
  await page.getByRole('button', {
    name: 'Новый проект',
    exact: true,
  }).click();
  await expect.element(editorText()).not.toHaveTextContent('Альфа: первая страница');
  expect(document.querySelector('[data-story-region="story"]')).not.toBe(oldRoot);
  finishImport();
  const allOldUrlsRevoked = () => oldUrls.every((url) => revokeUrl.mock.calls.some((cur) => cur[0] === url));
  await expect.poll(allOldUrlsRevoked).toBe(true);
  expect(document.querySelector('[data-testid="custom-badge"]')).toBeNull();
  expect(document.querySelector('[data-testid="native-visual"]')).toBeNull();
  expect(document.querySelector('[data-effect-id="2bc6bc04-e035-5dfa-8f9e-ef2bf5246580"]')).toBeNull();
  await page.getByRole('button', {
    name: 'Открыть проект',
    exact: true,
  }).click();
  await expect.element(editorText()).toHaveTextContent('Альфа: первая страница');
  await expect.element(page.getByTestId('native-visual')).toHaveTextContent('0');
  expect(document.querySelector('[data-testid="custom-badge"]')).not.toBeNull();
}, 60_000);

test('changes and saves the gain of a playing audio preview without replacing it', async () => {
  const { default: soundUrl } = await import('@root/tests/fixtures/multipage-book/assets/tone.wav?url');
  await writeBookFixture(project.directory, {
    type: 'book',
    textPresets: [],
    effectFolders: [],
    pages: [
      {
        id: 'preview',
        document: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Предпрослушивание усиления' }] }],
        },
      },
    ],
    effects: [
      {
        id: 'e44671fd-859b-57ef-8647-95af1e1d14a5',
        kind: 'audio',
        name: 'Усиленный звук',
        pageIds: ['preview'],
        options: {
          src: new URL(soundUrl, location.href).href,
          relativeVolume: 150,
        },
      },
    ],
  });

  const openProject = page.getByRole('button', { name: 'Открыть проект', exact: true });
  await openProject.click();
  await selectEffect('Усиленный звук');
  const settings = page.getByRole('dialog', { name: 'Эффекты страницы' });
  const audition = settings.getByRole('button', { name: 'Прослушать', exact: true });
  await expect.element(audition).toBeEnabled();
  const getAudio = () => store.getState().audioEffects.audioInstances['e44671fd-859b-57ef-8647-95af1e1d14a5'];
  const audio = getAudio();

  expect(audio?.relativeVolume).toBe(150);
  expect(audio?.playing()).toBe(false);
  await settings.getByRole('checkbox', { name: 'Зациклить только предпрослушивание' }).click();
  await audition.click();
  await expect.element(settings.getByRole('button', { name: 'Остановить', exact: true })).toBeEnabled();

  const volume = settings.getByRole('slider', { name: 'Относительная громкость' });
  await expect.poll(() => getAudio()?.playing()).toBe(true);
  await expect.element(settings.getByText('Подготавливаем аудио...')).not.toBeInTheDocument();
  await expect.element(volume).toHaveAttribute('aria-valuemax', '200');
  const thumb = volume.element();

  await expect.poll(() => thumb.closest('[inert]')).toBeNull();
  thumb.focus();
  expect(document.activeElement).toBe(thumb);
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(volume).toHaveAttribute('aria-valuenow', '151');
  await expect.poll(() => getAudio()?.relativeVolume).toBe(151);
  expect(getAudio()).toBe(audio);
  expect(audio?.playing()).toBe(true);

  await settings.getByRole('button', { name: 'Закрыть', exact: true }).click();
  const saved = await saveBook();
  expect(saved.effects.find((effect) => effect.kind === 'audio')?.options.relativeVolume).toBe(151);
  await openProject.click();
  await selectEffect('Усиленный звук');
  await expect.element(volume).toHaveAttribute('aria-valuenow', '151');
  await expect.element(audition).toBeEnabled();
  expect(getAudio()?.playing()).toBe(false);
});

test.each([
  ['unsupported codec', '/preview.unsupported-audio-codec'],
  ['corrupt audio', 'data:audio/wav;base64,AAAAAAAA'],
  ['failed request', '/missing-preview-audio.wav'],
])('shows an error for preview loading with %s', async (scenario, path) => {
  const src = new URL(path, location.href).href;

  if (scenario === 'failed request') {
    const response = await fetch(src);

    expect(response.status).toBe(404);
  }

  await writeBookFixture(project.directory, {
    type: 'book',
    textPresets: [],
    effectFolders: [],
    pages: [
      {
        id: 'preview',
        document: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Страница предпрослушивания' }] }],
        },
      },
    ],
    effects: [
      {
        id: 'fbf0311d-96cc-59e6-bb28-491dc3fa7e21',
        kind: 'audio',
        name: 'Проверка звука',
        pageIds: ['preview'],
        options: {
          src,
        },
      },
    ],
  });
  await page.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await expect.element(editorText()).toHaveTextContent('Страница предпрослушивания');
  await selectEffect('Проверка звука');
  const settings = page.getByRole('dialog', { name: 'Эффекты страницы' });
  await expect.element(settings.getByRole('alert')).toHaveTextContent('Не удалось загрузить аудио в Howler');
  await expect.element(settings.getByRole('button', { name: 'Прослушать', exact: true })).toBeDisabled();
  await expect.element(settings.getByText('Подготавливаем аудио...')).not.toBeInTheDocument();

  if (scenario === 'unsupported codec') {
    const { default: soundUrl } = await import('@root/tests/fixtures/multipage-book/assets/tone.wav?url');
    const input = settings.getByRole('textbox', { name: 'Путь к аудиофайлу' });
    const replacement = new URL(soundUrl, location.href).href;
    await input.fill(replacement);
    await expect.element(settings.getByRole('button', { name: 'Прослушать', exact: true })).toBeEnabled();
    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
  }
}, 30_000);

test('discarded preview loads cannot change playback status on another page or in another project', async () => {
  const { default: soundUrl } = await import('@root/tests/fixtures/multipage-book/assets/tone.wav?url');
  const goodSource = new URL(soundUrl, location.href).href;
  const pending: (() => void)[] = [];
  const readAsset = LocalProjectStorage.prototype.getAssetFile;
  vi.spyOn(LocalProjectStorage.prototype, 'getAssetFile').mockImplementation(function (
    this: LocalProjectStorage,
    filePath,
  ) {
    if (filePath === 'assets/slow-preview.wav') {
      return new Promise((_resolve, reject) => {
        pending.push(() => reject(new Error('Ошибка устаревшей загрузки')));
      });
    }

    return readAsset.call(this, filePath);
  });

  const opening = {
    id: 'opening',
    document: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Первая страница звука' }] }],
    },
  };
  const next = {
    id: 'next',
    document: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Другая страница звука' }] }],
    },
  };
  await writeBookFixture(project.directory, {
    type: 'book',
    textPresets: [],
    effectFolders: [],
    pages: [opening, next],
    effects: [
      {
        id: 'fbf0311d-96cc-59e6-bb28-491dc3fa7e21',
        kind: 'audio',
        name: 'Звук',
        pageIds: [opening.id],
        options: {
          src: 'assets/slow-preview.wav',
        },
      },
      {
        id: 'e7103aea-efe3-52b5-aa39-49abba97a01e',
        kind: 'audio',
        name: 'Звук',
        pageIds: [next.id],
        options: {
          src: goodSource,
        },
      },
    ],
  });
  const openProject = page.getByRole('button', { name: 'Открыть проект', exact: true });
  const assertPreviewReady = async () => {
    await selectEffect('Звук');
    const settings = page.getByRole('dialog', { name: 'Эффекты страницы' });
    await expect.element(settings.getByRole('button', { name: 'Прослушать', exact: true })).toBeEnabled();
    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
    await settings.getByRole('button', { name: 'Закрыть', exact: true }).click();
  };

  await openProject.click();
  await expect.element(editorText()).toHaveTextContent('Первая страница звука');
  await expect.poll(() => pending.length).toBeGreaterThan(0);
  await selectPage(2);
  pending.splice(0).forEach((fail) => fail());
  await assertPreviewReady();

  await selectPage(1);
  await expect.poll(() => pending.length).toBeGreaterThan(0);
  const nextDirectory = await project.directory.getDirectoryHandle('next-project', { create: true });
  await writeBookFixture(nextDirectory, {
    type: 'book',
    textPresets: [],
    effectFolders: [],
    pages: [next],
    effects: [
      {
        id: 'fbf0311d-96cc-59e6-bb28-491dc3fa7e21',
        kind: 'audio',
        name: 'Звук',
        pageIds: [next.id],
        options: {
          src: goodSource,
        },
      },
    ],
  });
  vi.stubGlobal('showDirectoryPicker', async () => nextDirectory);
  await openProject.click();
  await expect.element(editorText()).toHaveTextContent('Другая страница звука');
  pending.splice(0).forEach((fail) => fail());
  await assertPreviewReady();
}, 45_000);

test('book effect edits follow its UUID across pages and survive an empty scope', async () => {
  await saveBook();
  await page.getByRole('button', { name: 'Добавить страницу', exact: true }).click();
  await selectPage(1);
  await page.getByRole('button', { name: 'Эффекты страницы', exact: true }).click();
  await page.getByRole('button', { name: 'Создать эффект в корне', exact: true }).click();
  await page.getByRole('button', { name: 'Вибрация', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить вибрацию', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Эффекты страницы' });
  const effectName = dialog.getByRole('textbox', { name: 'Название эффекта' });
  await effectName.fill('Межстраничный импульс');
  await dialog.getByText(/Область действия/).click();
  await expect.element(dialog.getByRole('checkbox', { name: 'Страница 1', exact: true })).toBeChecked();
  await dialog.getByRole('checkbox', { name: 'Страница 2', exact: true }).click();
  await dialog.getByText('Папка и UUID', { exact: true }).click();
  const uuid = dialog.getByRole('textbox', { name: 'UUID эффекта' });
  await expect.element(uuid).toHaveAttribute('readonly');
  const id = (uuid.element() as HTMLInputElement).value;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  const assigned = await saveBook();

  expect(assigned.effects[0].pageIds).toEqual(assigned.pages.map(({ id }) => id));
  await selectPage(2);
  await selectEffect('Межстраничный импульс');
  await effectName.fill('Общий импульс');
  await expect.poll(async () => (await project.readDocument()).effects[0]?.name, { timeout: 8000 })
    .toBe('Общий импульс');
  await dialog.getByText(/Область действия/).click();
  await dialog.getByRole('checkbox', { name: 'Страница 2', exact: true }).click();
  await dialog.getByRole('button', { name: 'Дублировать', exact: true }).click();
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  const saved = await saveBook();

  expect(saved.effects).toHaveLength(2);
  expect(saved.effects[0].id).toBe(id);
  expect(saved.effects[1].id).not.toBe(id);
  expect(saved.effects[1].pageIds).toEqual(saved.effects[0].pageIds);
  expect(saved.effects[1].options).toEqual(saved.effects[0].options);
  await selectPage(1);
  await page.getByRole('button', { name: 'Страница 1 — действия', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить текущую страницу', exact: true }).click();
  const removal = page.getByRole('dialog', { name: 'Удалить страницу 1?' });
  expect(removal.getByText('Эффект останется без назначенных страниц', { exact: true }).all()).toHaveLength(2);
  await confirmPageChange({ title: 'Удалить страницу 1?', action: 'Удалить страницу' });
  const deleted = await saveBook();
  expect(deleted.effects.map(({ pageIds }) => pageIds)).toEqual([[], []]);
  expect(deleted.pages[0].document.attrs?.pageEffects).toBeUndefined();
  await page.getByRole('button', { name: 'Эффекты страницы', exact: true }).click();
  await dialog.getByRole('checkbox', { name: 'Все эффекты книги' }).click();
  await dialog.getByRole('searchbox', { name: 'Поиск эффектов' }).fill('копия');
  await dialog.getByRole('button', { name: /Общий импульс \(копия\)/ }).click();
  await expect.element(dialog.getByText(/Область действия — Без страниц/)).toBeVisible();
}, 60_000);
