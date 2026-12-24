import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import type { Locator, Page } from 'playwright';

import { openMediaReader, repoRoot, serveMediaBook } from '../media/mediaBrowserFixture';
import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

const firstText = 'Linked fragment';
const slideText = 'Text in a slide list';
const independentText = 'Local formatting';

const firstParagraph = {
  type: 'paragraph',
  content: [{
    type: 'text',
    text: firstText,
    marks: [
      { type: 'link', attrs: { href: 'https://example.com/note' } },
      { type: 'italic' },
    ],
  }],
};

const localParagraph = {
  type: 'paragraph',
  content: [{
    type: 'text',
    text: independentText,
    marks: [{ type: 'textStyle', attrs: { presetId: null, overrides: { color: '#A03060' } } }],
  }],
};

const slideList = {
  type: 'bulletList',
  content: [{
    type: 'listItem',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: slideText }] }],
  }],
};

const fixture = {
  type: 'book',
  textPresets: [],
  effectFolders: [],
  effects: [],
  pages: [
    { id: 'plain', document: { type: 'doc', content: [firstParagraph, localParagraph] } },
    {
      id: 'slide',
      document: {
        type: 'doc',
        content: [{ type: 'carousel', content: [{ type: 'carouselSlide', content: [slideList] }] }],
      },
    },
  ],
};

const setBook = async (editor: Page) => {
  await editor.evaluate(async (source) => {
    const root = await navigator.storage.getDirectory();
    const project = await root.getDirectoryHandle('media-authoring');
    const book = await project.getFileHandle('book.json');
    const writer = await book.createWritable();

    await writer.write(JSON.stringify(source));
    await writer.close();
  }, fixture);
  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
};

const selectText = async (editor: Page, text: string) => {
  const fragment = editor.locator('.tiptap').getByText(text, { exact: true });

  await fragment.selectText();
  await editor.waitForFunction((text) => getSelection()?.toString() === text, text);
};

const openFormat = async (editor: Page) => {
  await editor.getByRole('button', { name: 'Формат', exact: true }).click();

  return editor.getByRole('group', { name: 'Формат', exact: true });
};

const closeFormat = (panel: Locator) => panel.getByRole('button', { name: 'К тексту', exact: true }).click();

const openCatalog = async (panel: Locator) => {
  const summary = panel.getByText('Пресеты произведения', { exact: true });

  if (!await summary.evaluate((node) => node.parentElement?.hasAttribute('open'))) {
    await summary.click();
  }
};

const goToPage = (editor: Page, page: number) => editor
  .getByRole('navigation', { name: 'Страницы книги' })
  .getByRole('button', { name: `Страница ${page}`, exact: true }).click();

const formatted = (editor: Page, text: string) => editor
  .locator('.tiptap [data-book-resolved-style]').filter({ hasText: text });

const computed = (fragment: Locator) => fragment.evaluate((node) => {
  const {
    color,
    fontWeight,
    fontStyle,
  } = getComputedStyle(node);

  return { color, fontWeight, fontStyle };
});

test('edits a shared preset, preserves overrides and links, then reopens and builds it', async (context) => {
  const editor = await openMediaAuthor(context);
  await setBook(editor);
  await selectText(editor, firstText);
  let panel = await openFormat(editor);
  const preset = panel.getByRole('combobox', { name: 'Пресет текста', exact: true });

  await preset.selectOption('builtin.link');
  await formatted(editor, firstText).waitFor();
  await closeFormat(panel);
  await editor.keyboard.press('Control+z');
  await formatted(editor, firstText).waitFor({ state: 'detached' });
  await editor.keyboard.press('Control+Shift+z');
  await formatted(editor, firstText).waitFor();
  const afterBuiltin = await saveMediaAuthor(editor);
  assert.deepEqual(afterBuiltin.textPresets, [{
    id: 'builtin.link',
    name: 'Ссылка',
    style: { color: '#6DB8FF', underline: true },
  }]);

  await selectText(editor, independentText);
  panel = await openFormat(editor);
  await preset.selectOption('builtin.link');
  await closeFormat(panel);
  assert.equal(await formatted(editor, independentText).locator('xpath=ancestor::a').count(), 0);
  await editor.keyboard.press('Control+z');

  await selectText(editor, firstText);
  panel = await openFormat(editor);
  await panel.getByRole('button', { name: 'Отвязать пресет', exact: true }).click();
  assert.equal(await preset.inputValue(), '');
  assert.equal((await computed(formatted(editor, firstText))).color, 'rgb(109, 184, 255)');

  await openCatalog(panel);
  await panel.getByRole('combobox', { name: 'Редактировать пресет', exact: true }).selectOption('builtin.link');
  await panel.getByRole('button', { name: 'Удалить пресет', exact: true }).click();
  await panel.getByText('Пресет удалён', { exact: true }).waitFor();
  await closeFormat(panel);
  await editor.keyboard.press('Control+z');
  const restored = await saveMediaAuthor(editor);
  assert.deepEqual(restored.textPresets, afterBuiltin.textPresets);

  await selectText(editor, firstText);
  panel = await openFormat(editor);
  await openCatalog(panel);
  await panel.getByRole('textbox', { name: 'Название пресета', exact: true }).fill('Океан');
  await panel.getByRole('textbox', { name: 'Цвет пресета', exact: true }).fill('#2277AA');
  await panel.getByRole('combobox', { name: 'Начертание пресета', exact: true }).selectOption('700');
  await panel.getByRole('button', { name: 'Сохранить пресет', exact: true }).click();

  const customId = await preset.getByRole('option', { name: 'Океан', exact: true }).getAttribute('value');
  assert.ok(customId);
  await preset.selectOption(customId);
  await closeFormat(panel);

  await goToPage(editor, 2);
  await selectText(editor, slideText);
  panel = await openFormat(editor);
  await preset.selectOption(customId);
  await formatted(editor, slideText).waitFor();
  assert.equal((await computed(formatted(editor, slideText))).color, 'rgb(34, 119, 170)');

  await openCatalog(panel);
  const catalog = panel.getByRole('combobox', { name: 'Редактировать пресет', exact: true });
  await catalog.selectOption(customId);
  await panel.getByRole('button', { name: 'Удалить пресет', exact: true }).click();
  await panel.getByText('Пресет используется', { exact: false }).waitFor();
  await panel.getByRole('textbox', { name: 'Название пресета', exact: true }).fill('Море');
  await panel.getByRole('textbox', { name: 'Цвет пресета', exact: true }).fill('#119966');
  await panel.getByRole('button', { name: 'Сохранить пресет', exact: true }).click();
  await editor.waitForFunction(() => {
    const style = document.querySelector('.tiptap li [data-book-resolved-style]');

    return style && getComputedStyle(style).color === 'rgb(17, 153, 102)';
  });
  await catalog.selectOption('builtin.link');
  await panel.getByRole('button', { name: 'Удалить пресет', exact: true }).click();
  await panel.getByText('Пресет удалён', { exact: true }).waitFor();
  await closeFormat(panel);

  await goToPage(editor, 1);
  const linked = formatted(editor, firstText);
  await linked.waitFor();
  assert.deepEqual(await computed(linked), { color: 'rgb(17, 153, 102)', fontWeight: '700', fontStyle: 'italic' });
  assert.equal((await computed(formatted(editor, independentText))).color, 'rgb(160, 48, 96)');

  await selectText(editor, firstText);
  panel = await openFormat(editor);
  await panel.getByText('Дополнительное оформление', { exact: true }).click();
  await panel.getByRole('combobox', { name: 'Начертание фрагмента', exact: true }).selectOption('400');
  await panel.getByRole('button', { name: 'Базовое оформление для «цвет текста»' }).click();
  assert.notEqual((await computed(linked)).color, 'rgb(17, 153, 102)');
  await panel.getByRole('button', { name: 'Снять цвет текста', exact: true }).click();
  await closeFormat(panel);
  const overridden = await computed(linked);
  assert.equal(overridden.fontWeight, '400');

  const book = await saveMediaAuthor(editor);
  assert.deepEqual(book.textPresets, [{
    id: customId,
    name: 'Море',
    style: { color: '#119966', weight: 700 },
  }]);
  const firstMarks = book.pages[0].document.content?.[0].content?.[0].marks;
  assert.deepEqual(firstMarks?.find(({ type }) => type === 'textStyle')?.attrs, {
    presetId: customId,
    overrides: { weight: 400 },
  });

  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await linked.waitFor();
  assert.deepEqual(await saveMediaAuthor(editor), book);
  await editor.getByRole('button', { name: 'Собрать книгу', exact: true }).click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, origin);
  const link = reader.getByRole('link', { name: firstText, exact: true });
  assert.equal(await link.getAttribute('href'), 'https://example.com/note');
  assert.deepEqual(await computed(link.locator('span')), overridden);
  await reader.goto(`${origin}/?page=slide`);
  const slide = reader.getByRole('region', { name: 'Карусель' });
  const item = slide.locator('li span').filter({ hasText: slideText });
  assert.equal((await computed(item)).color, 'rgb(17, 153, 102)');
});
