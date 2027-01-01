import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import { readBookDocument } from '../../packages/book-builder/src/book';
import { assertContentDocument } from '../../packages/book-builder/src/content';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';
import {
  openMediaAuthor,
  readMediaAuthor,
  saveMediaAuthor,
  selectEditorMedia,
} from '../media/mediaEditorFixture';

const effectId = 'c056600e-acfa-4692-8eae-300327685fff';

test('authors a segment, restores the project and activates its effect in the built Reader', async (context) => {
  const author = await openMediaAuthor(context);
  const seed = await readMediaAuthor(author);

  seed.effects.push({
    id: effectId,
    kind: 'visual',
    name: 'Лесной фон',
    pageIds: [seed.pages[0].id],
    options: {
      definitionId: 'builtin.background',
      params: {
        kind: 'background',
        style: { backgroundColor: '#153021' },
      },
      placement: { region: 'storyViewport' },
      depth: { plane: 'background', order: 0 },
    },
  });
  const data = JSON.stringify(readBookDocument(seed));

  await author.evaluate(async (json) => {
    const root = await navigator.storage.getDirectory();
    const project = await root.getDirectoryHandle('media-authoring');
    const file = await project.getFileHandle('book.json');
    const writer = await file.createWritable();

    await writer.write(json);
    await writer.close();
  }, data);
  const button = (name: string) => author.getByRole('button', { name, exact: true });
  const canvas = author.locator('.tiptap');
  const menu = author.getByRole('group', { name: 'Сегменты', exact: true });

  await button('Открыть проект').click();
  await author.getByText('Проект открыт', { exact: true }).waitFor();
  await button('Сегменты').click();
  await button('Вставить сегмент').click();
  await canvas.press('Control+b');
  await author.keyboard.insertText('Текст в сегменте');
  await canvas.press('Enter');
  await author.keyboard.insertText('Открыть текстовое окно');
  await canvas.getByText('Открыть текстовое окно', { exact: true }).selectText();
  await button('Действия текста').click();
  await button('Новое окно по выделению').click();
  await author.getByRole('textbox', { name: 'Заголовок окна' }).fill('Окно из сегмента');
  await button('Сохранить заголовок').click();
  await author.keyboard.insertText('Содержимое окна');
  await button('К тексту страницы').click();
  await canvas.getByText('Текст в сегменте', { exact: true }).click();
  await author.keyboard.press('End');
  await button('Вставить').click();
  await button('Добавить изображение').click();
  const image = canvas.locator('[data-editor-media="image"] img');

  await selectEditorMedia(author, image);
  await author.getByLabel('Альтернативное описание').fill('Изображение сегмента');
  await author.getByLabel('Высота (пиксели)').fill('160');
  await canvas.getByText('Текст в сегменте', { exact: true }).click();
  await author.keyboard.press('End');
  await button('Вставить').click();
  await button('Добавить карусель').click();
  await button('Слайд 2').click();
  await button('Вставить').click();
  await button('Добавить видео').click();
  const video = canvas.locator('[data-editor-media="video"] video');

  await selectEditorMedia(author, video);
  await author.getByLabel('Повторять').check();
  await canvas.getByText('Текст в сегменте', { exact: true }).click();
  await button('Сегменты').click();
  await menu.getByRole('textbox', { name: 'Название сегмента' }).fill('Лесная тропа');
  await button('Сохранить название').click();
  const showLabel = menu.getByRole('checkbox', { name: 'Показывать название читателю', exact: true });
  const region = canvas.getByRole('region', { name: 'Лесная тропа' });

  assert.equal(await showLabel.isChecked(), false);
  assert.equal(await region.evaluate((element) => getComputedStyle(element, '::before').content), '"Лесная тропа"');
  await showLabel.check();
  await menu.getByRole('checkbox', { name: 'Начальный сегмент' }).check();
  await menu.getByRole('checkbox', { name: 'Визуальный эффект — Лесной фон' }).check();
  await button('Сегменты').click();

  const saved = await saveMediaAuthor(author);
  const document = saved.pages[0].document;

  assertContentDocument(document);
  const segment = document.content.find(({ type }) => type === 'segment');

  assert.equal(segment?.type, 'segment');
  assert.equal(segment.attrs.label, 'Лесная тропа');
  assert.equal(segment.attrs.showLabel, true);
  assert.equal(segment.attrs.isInitial, true);
  assert.deepEqual(segment.attrs.effectIds, [effectId]);
  const paragraph = segment.content.find((node) => node.type === 'paragraph');
  const savedImage = segment.content.find((node) => node.type === 'image');
  const carousel = segment.content.find((node) => node.type === 'carousel');
  const savedVideo = carousel?.content[1].content.find((node) => node.type === 'video');

  assert(paragraph);
  const text = paragraph.content?.[0];

  assert.equal(text?.type, 'text');
  assert.deepEqual(text.marks, [{ type: 'bold' }]);
  assert.equal(savedImage?.attrs.alt, 'Изображение сегмента');
  assert.equal(savedImage.attrs.height?.value, 160);
  assert.equal(savedVideo?.attrs.loop, true);

  await button('Открыть проект').click();

  await region.getByText('Текст в сегменте').waitFor();
  await region.getByRole('img', { name: 'Изображение сегмента' }).waitFor();
  const labelContent = await region.evaluate((element) => getComputedStyle(element, '::before').content);

  assert.equal(labelContent, '"Лесная тропа"');
  assert.deepEqual(await readMediaAuthor(author), saved);
  await button('Собрать книгу').click();
  await author.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });
  const toggle = reader.locator('#narrative').getByRole('button', { name: 'Лесная тропа', exact: true });

  await reader.locator(`[data-visual-surface="${effectId}"]`).waitFor();
  assert.equal(await reader.getByText('Лесная тропа', { exact: true }).isVisible(), true);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  await reader.locator('#narrative strong').getByText('Текст в сегменте', { exact: true }).waitFor();
  await reader.locator('[data-book-segment] [data-book-carousel]').waitFor();
  await reader.getByRole('img', { name: 'Изображение сегмента', exact: true }).waitFor();
  await reader.getByRole('button', { name: 'Открыть текстовое окно', exact: true }).click();
  const dialog = reader.getByRole('dialog', { name: 'Окно из сегмента' });

  await dialog.getByText('Содержимое окна', { exact: true }).waitFor();
  await reader.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
});
