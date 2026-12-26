import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import type { Locator, Page } from 'playwright';

import type { BookDocument } from '@active-book/book-builder/book';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';
import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

const firstText = 'Linked fragment';
const slideText = 'Text in a slide list';
const independentText = 'Local formatting';
const linkPresetId = 'ab.preset.link';

const firstParagraph = {
  type: 'paragraph',
  content: [
    {
      type: 'text',
      text: firstText,
      marks: [
        { type: 'link', attrs: { href: 'https://example.com/note' } },
        { type: 'italic' },
      ],
    },
  ],
};

const localParagraph = {
  type: 'paragraph',
  content: [
    {
      type: 'text',
      text: independentText,
      marks: [{ type: 'textStyle', attrs: { presetId: null, overrides: { color: '#A03060' } } }],
    },
  ],
};

const slideList = {
  type: 'bulletList',
  content: [
    {
      type: 'listItem',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: slideText }] }],
    },
  ],
};

const fixture: BookDocument = {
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

const setBook = async (editor: Page, book: BookDocument = fixture) => {
  const serializedBook = JSON.stringify(book);

  await editor.evaluate(async (source) => {
    const root = await navigator.storage.getDirectory();
    const project = await root.getDirectoryHandle('media-authoring');
    const book = await project.getFileHandle('book.json');
    const writer = await book.createWritable();

    await writer.write(source);
    await writer.close();
  }, serializedBook);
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

const closeFormat = async (panel: Locator) => {
  await panel.getByRole('button', { name: 'К тексту', exact: true }).click();

  const editor = panel.page();

  await editor.waitForFunction(() => document.activeElement?.matches('.tiptap'));
};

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

  return {
    color,
    fontWeight,
    fontStyle,
  };
});

test('edits a shared preset, preserves overrides and links, then reopens and builds it', async (context) => {
  const editor = await openMediaAuthor(context);
  await setBook(editor);
  await selectText(editor, firstText);
  let panel = await openFormat(editor);
  const preset = panel.getByRole('combobox', { name: 'Пресет текста', exact: true });

  await preset.selectOption(linkPresetId);
  await formatted(editor, firstText).waitFor();
  await closeFormat(panel);
  await editor.keyboard.press('Control+z');
  await formatted(editor, firstText).waitFor({ state: 'detached' });
  await editor.keyboard.press('Control+Shift+z');
  await formatted(editor, firstText).waitFor();
  const afterBuiltin = await saveMediaAuthor(editor);
  assert.deepEqual(afterBuiltin.textPresets, [
    {
      id: linkPresetId,
      name: 'Ссылка',
      style: { color: '#6DB8FF', underline: true },
    },
  ]);

  await selectText(editor, independentText);
  panel = await openFormat(editor);
  await preset.selectOption(linkPresetId);
  await closeFormat(panel);
  assert.equal(await formatted(editor, independentText).locator('xpath=ancestor::a').count(), 0);
  await editor.keyboard.press('Control+z');

  await selectText(editor, firstText);
  panel = await openFormat(editor);
  await panel.getByRole('button', { name: 'Отвязать пресет', exact: true }).click();
  assert.equal(await preset.inputValue(), '');
  assert.equal((await computed(formatted(editor, firstText))).color, 'rgb(109, 184, 255)');

  await openCatalog(panel);
  await panel.getByRole('combobox', { name: 'Редактировать пресет', exact: true }).selectOption(linkPresetId);
  await panel.getByRole('button', { name: 'Удалить пресет', exact: true }).click();
  await panel.getByText('Пресет удалён', { exact: true }).waitFor();
  await closeFormat(panel);
  await editor.keyboard.press('Control+z');
  const restoredMark = editor.locator('.tiptap [data-book-text-style]')
    .filter({ hasText: firstText })
    .and(editor.locator(`[data-book-text-style*='"presetId":"${linkPresetId}"']`));

  await restoredMark.waitFor();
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
  assert.match(customId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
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
  await catalog.selectOption(linkPresetId);
  await panel.getByRole('button', { name: 'Удалить пресет', exact: true }).click();
  await panel.getByText('Пресет удалён', { exact: true }).waitFor();
  await closeFormat(panel);

  await goToPage(editor, 1);
  const linked = formatted(editor, firstText);
  await linked.waitFor();
  assert.deepEqual(await computed(linked), {
    color: 'rgb(17, 153, 102)',
    fontWeight: '700',
    fontStyle: 'italic',
  });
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
  assert.deepEqual(book.textPresets, [
    {
      id: customId,
      name: 'Море',
      style: { color: '#119966', weight: 700 },
    },
  ]);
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
  const reader = await openMediaReader(context, { origin });
  const link = reader.getByRole('link', { name: firstText, exact: true });
  assert.equal(await link.getAttribute('href'), 'https://example.com/note');
  assert.deepEqual(await computed(link.locator('span')), overridden);
  await reader.goto(`${origin}/?page=slide`);
  const slide = reader.getByRole('region', { name: 'Карусель' });
  const item = slide.locator('li span').filter({ hasText: slideText });
  assert.equal((await computed(item)).color, 'rgb(17, 153, 102)');
});

test('keeps mixed selection separate from custom IDs and builds all builtin styles', async (context) => {
  const mixedText = 'Custom mixed preset';
  const prototypeText = 'Prototype key preset';
  const builtinSamples = [
    { id: 'ab.preset.action', text: 'Trigger sample' },
    { id: 'ab.preset.link', text: 'Link sample' },
    { id: 'ab.preset.comment', text: 'Comment sample' },
    { id: 'ab.preset.easterEgg', text: 'Easter egg sample' },
  ];
  const builtinParagraphs = builtinSamples.map(({ text }) => ({
    type: 'paragraph',
    content: [{ type: 'text', text }],
  }));
  const paragraph = {
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: mixedText,
        marks: [{ type: 'italic' }],
      },
      { type: 'text', text: ' and ' },
      {
        type: 'text',
        text: prototypeText,
        marks: [{ type: 'textStyle', attrs: { presetId: '__proto__', overrides: {} } }],
      },
    ],
  };
  const source: BookDocument = {
    ...fixture,
    textPresets: [
      {
        id: 'mixed',
        name: 'Custom mixed',
        style: { color: '#12467A' },
      },
      {
        id: '__proto__',
        name: 'Prototype key',
        style: { color: '#117733' },
      },
    ],
    pages: [
      {
        id: 'presets',
        document: { type: 'doc', content: [paragraph, ...builtinParagraphs] },
      },
    ],
  };

  const editor = await openMediaAuthor(context);
  await setBook(editor, source);
  const prototypeFragment = formatted(editor, prototypeText);
  const prototypeStyle = await computed(prototypeFragment);

  assert.equal(prototypeStyle.color, 'rgb(17, 119, 51)');

  for (const { id, text } of builtinSamples) {
    await selectText(editor, text);
    const panel = await openFormat(editor);
    const preset = panel.getByRole('combobox', { name: 'Пресет текста', exact: true });

    await preset.selectOption(id);
    await formatted(editor, text).waitFor();
    await closeFormat(panel);
  }

  await selectText(editor, mixedText);
  const panel = await openFormat(editor);
  const preset = panel.getByRole('combobox', { name: 'Пресет текста', exact: true });

  await preset.selectOption('mixed');
  const selectedPreset = await preset.inputValue();

  assert.equal(selectedPreset, 'mixed');
  await closeFormat(panel);

  await selectText(editor, `${mixedText} and ${prototypeText}`);
  await openFormat(editor);
  const mixedSelection = await preset.inputValue();

  assert.equal(mixedSelection, 'ab.internal.mixed');
  await closeFormat(panel);

  const saved = await saveMediaAuthor(editor);
  const savedIds = saved.textPresets.map(({ id }) => id);
  const expectedIds = builtinSamples.map(({ id }) => id);
  const serializedBook = JSON.stringify(saved);
  const savedBlocks = saved.pages[0].document.content ?? [];

  assert.deepEqual(savedIds, [
    'mixed',
    '__proto__',
    ...expectedIds,
  ]);
  assert.ok(!serializedBook.includes('ab.internal.mixed'));

  for (const [index, { id }] of builtinSamples.entries()) {
    const block = savedBlocks[index + 1];
    const mark = block.content?.[0].marks?.find(({ type }) => type === 'textStyle');

    assert.equal(mark?.attrs?.presetId, id);
  }

  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await prototypeFragment.waitFor();
  assert.deepEqual(await saveMediaAuthor(editor), saved);
  await editor.getByRole('button', { name: 'Собрать книгу', exact: true }).click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });
  const readerPrototype = reader.locator('#narrative span').filter({ hasText: prototypeText });
  const readerMixed = reader.locator('#narrative span').filter({ hasText: mixedText });
  const renderedPrototypeStyle = await computed(readerPrototype);
  const renderedMixedStyle = await computed(readerMixed);

  assert.equal(renderedPrototypeStyle.color, 'rgb(17, 119, 51)');
  assert.equal(renderedMixedStyle.color, 'rgb(18, 70, 122)');
});
