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
import { readBookDocument } from '@active-book/book-builder/book';
import { assertContentDocument } from '@active-book/book-builder/content';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';
import segmentEffectsFixture from '@root/tests/fixtures/segment-effects/book.json';

import { EditorScreen } from '@components/EditorScreen/EditorScreen';

import { workspaceEditor } from '../../EditorScreen/components/EditorWorkspace/tests/utils';

import '@active-book/common/styles';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>> | undefined;

const button = (name: string) => page.getByRole('button', { name, exact: true });
const settings = page.getByRole('group', { name: 'Сегменты', exact: true });
const checkbox = (name: string) => settings.getByRole('checkbox', { name, exact: true });

const showSettings = async () => {
  if (!document.querySelector('[popover]:popover-open')) {
    await button('Сегменты').click();
  }
};

const openBook = async (book?: BookDocument) => {
  project = await createProject();

  if (book) {
    await writeBookFixture(project.directory, book);
  }

  render(<EditorScreen />);
  await button('Открыть проект').click();
  await expect.element(page.getByText('Проект открыт', { exact: true })).toBeVisible();

  return workspaceEditor();
};

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project?.dispose();
  project = undefined;
});

test('wraps whole formatted blocks and unwraps them through page-local history', async () => {
  const editor = await openBook(readBookDocument(segmentEffectsFixture));

  const image = {
    type: 'image',
    attrs: {
      src: 'assets/picture.svg',
      width: { value: 55, unit: '%' },
      fit: 'cover',
    },
  };
  const video = {
    type: 'video',
    attrs: {
      src: 'assets/movie.webm',
      poster: 'assets/picture.svg',
      loop: true,
    },
  };
  const component = { type: 'coreComponent', attrs: { name: 'Counter' } };

  act(() => {
    editor.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Текст ' },
            {
              type: 'text',
              text: 'жирный',
              marks: [{ type: 'bold' }],
            },
            {
              type: 'text',
              text: ' ссылка',
              marks: [
                { type: 'link', attrs: { href: 'https://example.com/note' } },
                { type: 'textStyle', attrs: { presetId: 'ab.preset.action', overrides: {} } },
              ],
            },
          ],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [
            {
              type: 'text',
              text: 'Заголовок',
              marks: [{ type: 'italic' }],
            },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Элемент списка' }],
                },
              ],
            },
          ],
        },
        image,
        video,
        {
          type: 'carousel',
          content: [
            { type: 'carouselSlide', content: [image, component] },
            { type: 'carouselSlide', content: [video] },
          ],
        },
        component,
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Конец выделения' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'После' }],
        },
      ],
    });
  });
  const original = editor.getJSON();
  const { doc } = editor.state;
  const { lastChild } = doc;
  if (!lastChild) {
    throw new Error('В тестовой книге нет завершающего абзаца');
  }

  const lastBlockStart = doc.content.size - lastChild.nodeSize;

  act(() => editor.commands.setTextSelection({ from: 3, to: lastBlockStart - 2 }));
  await button('Сегменты').click();
  await button('Обернуть блоки в сегмент').click();

  const wrapped = editor.getJSON();

  expect(wrapped.content?.[0]?.type).toBe('segment');
  expect(wrapped.content?.[0]?.content).toEqual(original.content?.slice(0, -1));
  expect(wrapped.content?.[1]).toEqual(original.content?.at(-1));

  act(() => editor.commands.undo());
  expect(editor.getJSON()).toEqual(original);
  act(() => editor.commands.redo());
  expect(editor.getJSON()).toEqual(wrapped);
  act(() => editor.commands.setTextSelection(3));
  await button('Сегменты').click();
  await settings.getByRole('textbox', { name: 'Название сегмента' }).fill('Глава');
  await button('Сохранить название').click();
  await expect.element(page.getByRole('region', { name: 'Глава' })).toBeVisible();

  await button('Снять обёртку сегмента').click();
  expect(editor.getJSON()).toEqual(original);
  act(() => editor.commands.undo());
  expect(editor.getJSON().content?.[0]?.attrs?.label).toBe('Глава');
  act(() => editor.commands.redo());
  expect(editor.getJSON()).toEqual(original);
});

test('switches the initial segment atomically and confirms deletion', async () => {
  const editor = await openBook();
  const initialIds = () => editor.getJSON().content?.filter((node) => node.attrs?.isInitial)
    .map((node) => node.attrs?.id);

  act(() => {
    editor.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'До сегментов' }],
        },
      ],
    });
    editor.commands.setTextSelection(1);
  });
  await button('Сегменты').click();
  await button('Вставить сегмент').click();
  const first = editor.getJSON().content?.[1]?.attrs?.id;

  expect(first).toBeTruthy();
  await button('Сегменты').click();
  await checkbox('Начальный сегмент').click();
  expect(initialIds()).toEqual([first]);
  await button('Сегменты').click();

  act(() => editor.commands.setTextSelection(1));
  await button('Сегменты').click();
  await button('Вставить сегмент').click();
  const second = editor.getJSON().content?.[1]?.attrs?.id;

  expect(second).toBeTruthy();
  expect(second).not.toBe(first);
  act(() => editor.commands.insertContent('Удаляемый текст'));
  await button('Сегменты').click();
  await expect.element(button('Вставить сегмент')).toBeDisabled();
  await expect.element(button('Обернуть блоки в сегмент')).toBeDisabled();
  await checkbox('Начальный сегмент').click();
  expect(initialIds()).toEqual([second]);

  act(() => editor.commands.undo());
  expect(initialIds()).toEqual([first]);
  act(() => editor.commands.redo());
  expect(initialIds()).toEqual([second]);

  await showSettings();
  await checkbox('Начальный сегмент').click();
  expect(initialIds()).toEqual([]);
  await button('Удалить сегмент').click();
  expect(editor.getJSON().content?.length).toBe(3);
  await button('Отмена').click();
  expect(editor.getJSON().content?.length).toBe(3);
  await button('Удалить сегмент').click();
  await button('Удалить сегмент с содержимым').click();
  expect(editor.getJSON().content?.length).toBe(2);
  expect(editor.getText()).not.toContain('Удаляемый текст');

  act(() => editor.commands.undo());
  expect(editor.getJSON().content?.[1]?.attrs?.id).toBe(second);
  expect(editor.getText()).toContain('Удаляемый текст');
});

test('assigns effects of every kind and explains incompatible effects', async () => {
  const book = readBookDocument(segmentEffectsFixture);
  const document = book.pages[0].document;

  assertContentDocument(document);
  const target = document.content.find((node) => node.type === 'segment');

  if (!target || target.type !== 'segment') {
    throw new Error('В тестовой книге нет сегмента');
  }

  target.attrs.effectIds = [];
  const bird = book.effects.find((effect) => effect.name === 'Птица');

  if (bird?.kind !== 'audio') {
    throw new Error('В тестовой книге нет аудиоэффекта «Птица»');
  }

  target.content.push({
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: 'Послушать птицу внутри сегмента',
        marks: [
          {
            type: 'textAction',
            attrs: {
              id: 'bird-in-segment',
              type: 'audio',
              effectId: bird.id,
              command: 'play',
            },
          },
        ],
      },
    ],
  });
  book.effects.push({
    ...bird,
    id: crypto.randomUUID(),
    name: 'Автозапуск',
    options: { ...bird.options, autoPlay: 'onPageEnter' },
  });
  book.effects.push({
    ...bird,
    id: crypto.randomUUID(),
    name: 'Другая страница',
    pageIds: [book.pages[1].id],
  });

  const editor = await openBook(book);
  let position = 0;

  editor.state.doc.forEach((node, offset) => {
    if (node.type.name === 'segment' && node.attrs.id === target.attrs.id) {
      position = offset + 2;
    }
  });

  act(() => editor.commands.setTextSelection(position));
  await button('Сегменты').click();
  await expect.element(checkbox('Аудио — Птица')).toBeDisabled();
  await expect.element(checkbox('Аудио — Птица')).toHaveAccessibleDescription(
    'Эффект используется текстовым действием на этой странице',
  );
  await expect.element(checkbox('Аудио — Автозапуск')).toBeDisabled();
  await expect.element(checkbox('Аудио — Автозапуск')).toHaveAccessibleDescription(
    'В настройках эффекта включён автозапуск',
  );
  await expect.element(checkbox('Аудио — Другая страница')).toBeDisabled();
  await expect.element(checkbox('Аудио — Другая страница')).toHaveAccessibleDescription(
    'Эффект не назначен этой странице',
  );

  const names = [
    'Лес',
    'Зелёный фон',
    'TGZ range',
    'Первый импульс',
    'Фонарик',
  ];
  const expected: string[] = [];

  for (const nameCur of names) {
    const escaped = new RegExp(` — ${nameCur}$`, 'u');

    await settings.getByRole('checkbox', { name: escaped }).click();
    const effect = book.effects.find(({ name }) => name === nameCur);

    if (!effect) {
      throw new Error(`Эффект «${nameCur}» отсутствует в тестовой книге`);
    }

    expected.push(effect.id);
  }

  const getAssigned = () => {
    const node = editor.getJSON().content?.find(({ attrs }) => attrs?.id === target.attrs.id);

    return node?.attrs?.effectIds;
  };

  expect(getAssigned()).toEqual(expected);
  act(() => editor.commands.undo());
  expect(getAssigned()).toEqual(expected.slice(0, -1));
  act(() => editor.commands.redo());
  expect(getAssigned()).toEqual(expected);

  await showSettings();
  await button('Сегменты').click();
  await button('Эффекты страницы').click();
  const catalog = page.getByRole('dialog', { name: 'Эффекты страницы' });
  const forest = catalog.getByRole('button', { name: /^Лес /u });

  await forest.click();
  const autoplay = catalog.getByRole('combobox', { name: 'Автозапуск' });
  const error = catalog.getByText(/^Эффект назначен сегменту страницы 1/u);

  await autoplay.selectOptions('onPageEnter');
  await expect.element(error).toBeVisible();
  await catalog.getByText(/^Область действия —/u).click();
  await catalog.getByRole('button', { name: 'Снять все назначения', exact: true }).click();
  await expect.element(error).toBeVisible();
  await catalog.getByRole('button', { name: 'Удалить эффект', exact: true }).click();
  await expect.element(error).toBeVisible();
  await catalog.getByRole('button', { name: 'Закрыть', exact: true }).click();

  expect(getAssigned()).toEqual(expected);
  const block = editor.state.doc.content.content.find(({ attrs }) => attrs.id === target.attrs.id);
  const action = block?.lastChild?.firstChild?.marks[0];

  expect(action?.type.name).toBe('textAction');
  expect(action?.attrs).toMatchObject({ effectId: bird.id, command: 'play' });
});
