import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import type { Page } from 'playwright';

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

const button = (editor: Page, name: string) => editor.getByRole('button', { name, exact: true });

const insert = async (editor: Page, name: string) => {
  await button(editor, 'Вставить').click();
  await button(editor, name).click();
};

type NewWindow = {
  phrase: string;
  title: string;
};

const createWindow = async (editor: Page, { phrase, title }: NewWindow) => {
  await editor.locator('.tiptap').getByText(phrase, { exact: true }).selectText();
  await button(editor, 'Действия текста').click();
  await button(editor, 'Новое окно по выделению').click();
  await editor.getByRole('textbox', { name: 'Заголовок окна' }).fill(title);
  await button(editor, 'Сохранить заголовок').click();
};

test('authors and restores window media settings and carousel content with page-local history', async (context) => {
  const editor = await openMediaAuthor(context);
  const canvas = editor.locator('.tiptap');
  const editingWindow = canvas.locator('[data-story-window-visible]');
  const image = editingWindow.locator('[data-editor-media="image"] img');

  await canvas.click();
  await editor.keyboard.insertText('Picture phrase');
  await editor.keyboard.press('Enter');
  await editor.keyboard.insertText('Gallery phrase');
  await editor.keyboard.press('Enter');
  await editor.keyboard.insertText('Mixed phrase');

  await createWindow(editor, { phrase: 'Picture phrase', title: 'Authored picture' });
  await insert(editor, 'Добавить изображение');
  await selectEditorMedia(editor, image);
  await editor.getByLabel('Альтернативное описание').fill('Window portrait');
  await editor.getByLabel('Ширина', { exact: true }).fill('65');
  await editor.getByLabel('Высота (пиксели)').fill('160');
  await button(editor, 'К тексту страницы').click();

  await createWindow(editor, { phrase: 'Gallery phrase', title: 'Authored gallery' });
  await insert(editor, 'Добавить карусель');
  await editingWindow.getByRole('button', { name: 'Слайд 1', exact: true }).click();
  await editingWindow.locator('[data-type="carouselSlide"]:not([hidden]) p').click();
  await editor.keyboard.insertText('Text slide');
  await editingWindow.getByRole('button', { name: 'Слайд 2', exact: true }).click();
  await insert(editor, 'Добавить видео');
  const video = editingWindow.locator('[data-editor-media="video"] video');

  await video.waitFor();
  await canvas.press('Control+z');
  await video.waitFor({ state: 'detached' });
  await canvas.press('Control+Shift+z');
  await selectEditorMedia(editor, video);
  await editor.getByLabel('Автовоспроизведение').check();
  await editor.getByLabel('Повторять').check();
  await editor.getByLabel('Постер (путь в assets/)').fill('assets/a #%.svg');
  await editor.getByLabel('Высота (пиксели)').fill('170');

  await selectEditorMedia(editor, video);
  await canvas.press('Backspace');
  await video.waitFor({ state: 'detached' });
  await canvas.press('Control+z');
  await video.waitFor();
  await button(editor, 'К тексту страницы').click();

  await createWindow(editor, { phrase: 'Mixed phrase', title: 'Authored mixed' });
  await canvas.press('Control+b');
  await editor.keyboard.insertText('Bold caption');
  await insert(editor, 'Добавить изображение');
  await selectEditorMedia(editor, image);
  await insert(editor, 'Добавить видео');
  await selectEditorMedia(editor, video);
  await insert(editor, 'Добавить параграф');
  await editor.keyboard.insertText('After media');
  await button(editor, 'К тексту страницы').click();

  const saved = await saveMediaAuthor(editor);
  const document: unknown = saved.pages[0].document;

  assertContentDocument(document);
  const [
    first,
    second,
    third,
    picture,
    gallery,
    mixed,
  ] = document.content;

  const visiblePhrases = [
    first,
    second,
    third,
  ].map((node) => {
    assert.equal(node.type, 'paragraph');
    const text = node.content?.[0];

    return text?.type === 'text' && text.text;
  });

  assert.deepEqual(visiblePhrases, [
    'Picture phrase',
    'Gallery phrase',
    'Mixed phrase',
  ]);
  assert.equal(picture.type, 'storyWindow');
  assert.equal(picture.content.length, 1);
  const [portrait] = picture.content;

  assert.equal(portrait.type, 'image');
  assert.equal(portrait.attrs.alt, 'Window portrait');
  assert.deepEqual(portrait.attrs.width, { value: 65, unit: '%' });
  assert.deepEqual(portrait.attrs.height, { value: 160, unit: 'px' });
  assert.equal(gallery.type, 'storyWindow');
  const [carousel] = gallery.content;

  assert.equal(carousel.type, 'carousel');
  assert.equal(carousel.content.length, 2);
  const [clip] = carousel.content[1].content;

  assert.equal(clip.type, 'video');
  assert.equal(clip.attrs.poster, 'assets/a #%.svg');
  assert.equal(clip.attrs.autoPlay, true);
  assert.equal(clip.attrs.loop, true);
  assert.deepEqual(clip.attrs.height, { value: 170, unit: 'px' });
  assert.equal(mixed.type, 'storyWindow');
  assert.deepEqual(mixed.content.map(({ type }) => type), [
    'paragraph',
    'image',
    'video',
    'paragraph',
  ]);

  await button(editor, 'Открыть проект').click();
  await canvas.getByText('Gallery phrase', { exact: true }).waitFor();
  assert.deepEqual(await readMediaAuthor(editor), saved);
  await button(editor, 'Собрать книгу').click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });

  await button(reader, 'Picture phrase').click();
  const pictureDialog = reader.getByRole('dialog', { name: 'Authored picture' });

  await pictureDialog.getByRole('img', { name: 'Window portrait' }).waitFor();
  assert.equal(await pictureDialog.getAttribute('data-mode'), 'media');
  await reader.keyboard.press('Escape');
  await pictureDialog.waitFor({ state: 'detached' });
  await button(reader, 'Gallery phrase').click();
  const galleryDialog = reader.getByRole('dialog', { name: 'Authored gallery' });

  await galleryDialog.getByText('Text slide', { exact: true }).waitFor();
  await galleryDialog.getByRole('button', { name: 'Следующий слайд' }).click();
  await reader.locator('[role="dialog"][data-mode="media"]').waitFor();
  assert.match(await galleryDialog.locator('video').getAttribute('poster') ?? '', /a%20%23%25\.svg/u);
  await reader.keyboard.press('Escape');
  await galleryDialog.waitFor({ state: 'detached' });
  await button(reader, 'Mixed phrase').click();
  const mixedDialog = reader.getByRole('dialog', { name: 'Authored mixed' });

  await mixedDialog.locator('strong').filter({ hasText: 'Bold caption' }).waitFor();
  await mixedDialog.getByText('After media', { exact: true }).waitFor();
  assert.equal(await mixedDialog.getAttribute('data-mode'), 'default');
  assert.equal(await mixedDialog.locator('img, video').count(), 2);
});
