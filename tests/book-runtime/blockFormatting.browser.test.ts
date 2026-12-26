import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';
import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

test('authors and builds an aligned nested list on a carousel slide', async (context) => {
  const editor = await openMediaAuthor(context);
  const formatButton = editor.getByRole('button', { name: 'Формат', exact: true });
  const format = editor.getByRole('group', { name: 'Формат', exact: true });
  const returnToText = format.getByRole('button', { name: 'К тексту', exact: true });
  const slide = editor.locator('.tiptap [data-type="carouselSlide"]:not([hidden])');

  await editor.getByRole('button', { name: 'Вставить', exact: true }).click();
  await editor.getByRole('button', { name: 'Добавить карусель', exact: true }).click();
  await editor.getByRole('button', { name: 'Слайд 1', exact: true }).click();
  await slide.locator('p').click();
  await formatButton.click();
  await format.getByRole('button', { name: 'Маркированный список', exact: true }).click();
  await returnToText.click();
  await editor.keyboard.press('Control+b');
  await editor.keyboard.type('First item');
  await editor.keyboard.press('Control+b');
  await editor.keyboard.press('Enter');
  await editor.keyboard.type('Nested item');
  await editor.keyboard.press('Tab');

  const nested = slide.locator('ul ul p').filter({ hasText: 'Nested item' });
  await nested.waitFor();
  await formatButton.click();
  await format.getByRole('combobox', { name: 'Выравнивание' }).selectOption('center');
  await returnToText.click();

  await slide.getByText('First item', { exact: true }).click();
  await formatButton.click();
  await format.getByRole('button', { name: 'Нумерованный список', exact: true }).click();
  await returnToText.click();

  const book = await saveMediaAuthor(editor);
  const carousel = book.pages[0].document.content?.find(({ type }) => type === 'carousel');
  const ordered = carousel?.content?.[0].content?.[0];
  assert.equal(ordered?.type, 'orderedList');
  const nestedBlock = ordered?.content?.[0].content?.[1].content?.[0].content?.[0];
  assert.equal(nestedBlock?.attrs?.textAlign, 'center');

  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await slide.locator('ol ul p').filter({ hasText: 'Nested item' }).waitFor();
  assert.deepEqual(await saveMediaAuthor(editor), book);

  await editor.getByRole('button', { name: 'Собрать книгу', exact: true }).click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();
  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });
  const carouselRegion = reader.getByRole('region', { name: 'Карусель' });
  const outer = carouselRegion.locator('ol > li > p > strong').filter({ hasText: 'First item' });
  const inner = carouselRegion.locator('ol > li > ul > li > p').filter({ hasText: 'Nested item' });
  await outer.waitFor();
  await inner.waitFor();
  assert.equal(await inner.evaluate((element) => getComputedStyle(element).textAlign), 'center');
  assert.equal(await inner.evaluate((element) => getComputedStyle(element).textIndent), '0px');
});
