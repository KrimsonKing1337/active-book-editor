import { cleanup } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { store } from '@active-book/core/store';

import { LocalProjectStorage } from '@project/storage';

import {
  audioId,
  sourceUrl,
  button,
  dialog,
  defer,
  openAudioProject,
} from './audioPreviewFixture';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

const loadingText = 'Подготавливаем аудио...';

let project: Awaited<ReturnType<typeof openAudioProject>>;

const heading = () => dialog().getByRole('heading', { name: 'Звук дождя', exact: true });
const loading = () => dialog().getByRole('status').filter({ hasText: loadingText });
const sourceInput = () => dialog().getByRole('textbox', { name: 'Путь к аудиофайлу' });

beforeEach(async () => {
  project = await openAudioProject();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

const startPendingSource = async (path = 'assets/waiting.wav') => {
  const request = defer<File>();

  vi.spyOn(LocalProjectStorage.prototype, 'getAssetFile').mockReturnValueOnce(request.promise);
  await sourceInput().fill(path);
  await expect.element(loading()).toBeVisible();

  return request;
};

test('restores focus to Stop after keyboard playback starts', async () => {
  const audio = store.getState().audioEffects.audioInstances[audioId];
  if (!audio) {
    throw new Error('The preview audio instance is missing');
  }

  const start = defer<void>();
  const realPlay = audio.play.bind(audio);
  vi.spyOn(audio, 'play').mockImplementationOnce(async () => {
    await start.promise;
    await realPlay();
  });

  await dialog().getByRole('checkbox', { name: 'Зациклить только предпрослушивание' }).click();
  const original = button('Прослушать').element();

  original.focus();
  await userEvent.keyboard('{Enter}');

  try {
    await expect.element(loading()).toBeVisible();
    expect(original.closest('[inert]')).not.toBeNull();
  } finally {
    start.complete();
  }

  await expect.element(loading()).not.toBeInTheDocument();
  await expect.element(button('Остановить')).toHaveFocus();
  expect(document.activeElement).toBe(original);
});

test('ignores repeated preview activation while the first playback is starting', async () => {
  const audio = store.getState().audioEffects.audioInstances[audioId];

  if (!audio) {
    throw new Error('The preview audio instance is missing');
  }

  const start = defer<void>();
  const realPlay = audio.play.bind(audio);
  const play = vi.spyOn(audio, 'play').mockImplementation(async () => {
    await start.promise;
    await realPlay();
  });

  await dialog().getByRole('checkbox', { name: 'Зациклить только предпрослушивание' }).click();
  const original = button('Прослушать').element();

  if (!(original instanceof HTMLButtonElement)) {
    start.complete();

    throw new Error('Expected the preview button');
  }

  try {
    original.click();
    original.click();

    expect(play).toHaveBeenCalledTimes(1);
  } finally {
    start.complete();
  }

  await expect.element(button('Остановить')).toBeEnabled();
  await button('Остановить').click();
  await expect.element(button('Прослушать')).toBeEnabled();
});

test('returns to the source input after a preparation error and a successful retry', async () => {
  const request = await startPendingSource();

  request.fail(new Error('Файл недоступен'));
  await expect.element(dialog().getByRole('alert')).toHaveTextContent('Файл недоступен');
  await expect.element(sourceInput()).toHaveFocus();

  const retry = await startPendingSource('assets/retry.wav');
  const bytes = await (await fetch(sourceUrl)).blob();

  retry.complete(new File([bytes], 'waiting.wav', { type: 'audio/wav' }));
  await expect.element(button('Прослушать')).toBeEnabled();
  await expect.element(loading()).not.toBeInTheDocument();
  await expect.element(sourceInput()).toHaveFocus();
});

test.each(['work area', 'body'])('finishing preparation preserves external focus on %s', async (target) => {
  const request = await startPendingSource();
  const workspace = page.getByRole('textbox', { name: 'Текст страницы' });

  await expect.element(heading()).toHaveFocus();
  await workspace.click();
  await userEvent.keyboard('text');
  await expect.element(workspace).toHaveFocus();
  const editor = workspace.element();

  if (target === 'body') {
    editor.blur();
  }

  const outside = document.activeElement;
  if (target === 'body') {
    expect(outside).toBe(document.body);
  } else {
    expect(outside).toBe(editor);
  }
  request.fail(new Error('Файл недоступен'));
  await expect.element(dialog().getByRole('alert')).toHaveTextContent('Файл недоступен');
  await expect.element(loading()).not.toBeInTheDocument();
  expect(document.activeElement).toBe(outside);
});

test('keeps focus on the inspector heading when the original control becomes unavailable', async () => {
  const original = sourceInput().element();
  const request = await startPendingSource();

  original.setAttribute('disabled', '');
  request.fail(new Error('Файл недоступен'));
  await expect.element(dialog().getByRole('alert')).toHaveTextContent('Файл недоступен');
  await expect.element(loading()).not.toBeInTheDocument();
  await expect.element(heading()).toHaveFocus();
});

test.each([
  'close',
  'collapse',
  'change effect',
  'change page',
  'change book',
])('ignores a retired focus target on %s during preparation', async (action) => {
  const original = sourceInput().element();
  const request = await startPendingSource();

  switch (action) {
    case 'close':
      await dialog().getByRole('button', { name: 'Закрыть', exact: true }).click();
      await expect.element(button('Эффекты страницы')).toHaveFocus();
      break;
    case 'collapse':
      await button('Свернуть окно').click();
      await expect.element(button('Развернуть окно')).toHaveFocus();
      break;
    case 'change effect':
      await button('К каталогу').click();
      await dialog().getByRole('button', { name: /^Импульс / }).click();
      await expect.element(dialog().getByRole('heading', { name: 'Импульс' })).toHaveFocus();
      break;
    case 'change page':
      await button('Страница 2').click();
      await expect.element(button('Страница 2')).toHaveFocus();
      break;
    case 'change book':
      await button('Новый проект').click();
      await expect.element(dialog()).not.toBeInTheDocument();
      break;
  }

  const next = document.activeElement;
  expect(original.isConnected).toBe(false);
  request.fail(new Error('Запоздалая ошибка подготовки'));
  await new Promise(requestAnimationFrame);
  await expect.element(page.getByText('Запоздалая ошибка подготовки')).not.toBeInTheDocument();
  expect(document.activeElement).toBe(next);
});
