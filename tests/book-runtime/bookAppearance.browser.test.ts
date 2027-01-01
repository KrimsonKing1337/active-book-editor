import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import type { Page } from 'playwright';

import { repoRoot } from '../media/mediaBrowserFixture';
import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

import { openReader } from './readerPreviewWorkflow';

const openFixture = async (editor: Page) => {
  const projectFiles = [
    {
      filename: 'book.json',
      source: path.join(repoRoot, 'tests/fixtures/declarative-segments/book.json'),
    },
    {
      filename: 'assets/tone.wav',
      source: path.join(repoRoot, 'tests/fixtures/multipage-book/assets/tone.wav'),
    },
  ];

  const files = await Promise.all(projectFiles.map(async ({ filename, source }) => {
    return { filename, bytes: [...await readFile(source)] };
  }));

  await editor.evaluate(async (files) => {
    const storage = await navigator.storage.getDirectory();
    const project = await storage.getDirectoryHandle('media-authoring');

    for (const { filename, bytes } of files) {
      const parts = filename.split('/');
      const name = parts.pop()!;
      let directory = project;

      for (const part of parts) {
        directory = await directory.getDirectoryHandle(part, { create: true });
      }

      const handle = await directory.getFileHandle(name, { create: true });
      const writer = await handle.createWritable();

      await writer.write(new Uint8Array(bytes));
      await writer.close();
    }
  }, files);
};

const openAppearance = async (editor: Page) => {
  await editor.getByRole('button', { name: 'Оформление произведения', exact: true }).click();

  return editor.getByRole('group', { name: 'Оформление произведения' });
};

const checkPalette = async (page: Page, palette: {
  background: string;
  text: string
}) => {
  const viewport = page.locator('#story-viewport');
  const narrative = viewport.locator('#narrative');

  await page.waitForFunction(({ background, text }) => {
    const viewport = document.getElementById('story-viewport');
    const narrative = document.getElementById('narrative');

    return viewport && narrative
      && getComputedStyle(viewport).backgroundColor === background
      && getComputedStyle(narrative).color === text;
  }, palette);

  assert.equal(await narrative.isVisible(), true);
};

test('saves and reopens book appearance and applies it in compiled Readers', async (context) => {
  const editor = await openMediaAuthor(context);

  await openFixture(editor);

  const reopen = async () => {
    await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
    await editor.getByText('Проект открыт', { exact: true }).waitFor();
    await editor.getByRole('button', { name: 'Страница 2', exact: true }).click();
    await editor.locator('#story-shell[data-page-id="forest"] .tiptap [data-text-action]').first().waitFor();
  };

  await reopen();

  const themeCases = [
    {
      base: 'light',
      accent: '#267742',
      rgb: 'rgb(38, 119, 66)',
      background: 'rgb(255, 255, 255)',
      text: 'rgb(32, 32, 32)',
      chrome: 'rgb(16, 16, 16)',
    },
    {
      base: 'dark',
      accent: '#ce4036',
      rgb: 'rgb(206, 64, 54)',
      background: 'rgb(17, 17, 17)',
      text: 'rgb(245, 245, 245)',
      chrome: 'rgb(248, 248, 248)',
    },
  ] as const;

  for (const {
    base,
    accent,
    rgb,
    background,
    text,
    chrome,
  } of themeCases) {
    if (base === 'dark') {
      // Supply a light editor shell. The production editor chrome has a fixed palette.
      await editor.addStyleTag({ content: `
        body, #root header { color: #202020; background: #f8f8f8; }
        #root header button { color: #202020; background: #fff; }
      ` });
    }

    let panel = await openAppearance(editor);
    await panel.getByLabel('Базовая тема').selectOption(base);
    await panel.getByLabel('Акцентный цвет').fill(accent);
    await editor.keyboard.press('Escape');
    await checkPalette(editor, { background, text });

    const editorHeader = editor.locator('#root header').first();
    const editorSegment = editor.locator('#narrative .tiptap [data-segment-label]').first();
    const editorTrigger = editor.locator('#narrative .tiptap [data-text-action]').first();

    assert.equal(await editorHeader.evaluate((node) => getComputedStyle(node).backgroundColor), chrome);
    assert.equal(await editorSegment.evaluate((node) => getComputedStyle(node).borderTopColor), rgb);
    assert.equal(await editorTrigger.evaluate((node) => getComputedStyle(node).textDecorationColor), rgb);

    const edit = ` Правка для ${base}.`;
    await editor.locator('#narrative .tiptap > p').first().click();
    await editor.keyboard.press('End');
    await editor.keyboard.insertText(edit);

    const saved = await saveMediaAuthor(editor);
    assert.deepEqual(saved.appearance, { base, accent });

    await reopen();
    await checkPalette(editor, { background, text });
    panel = await openAppearance(editor);
    assert.equal(await panel.getByLabel('Базовая тема').inputValue(), base);
    assert.equal(await panel.getByLabel('Акцентный цвет').inputValue(), accent);
    await editor.getByRole('button', { name: 'Оформление произведения', exact: true }).click();

    const reader = await openReader(editor);
    await reader.getByRole('button', { name: 'Начать читать', exact: true }).click();
    await reader.locator('#story-shell[data-page-id="intro"] [data-story-content]:not([inert])').waitFor();
    await reader.locator('#narrative').press('ArrowRight');

    const narrative = reader.locator('#story-shell[data-page-id="forest"] #narrative');
    const active = narrative.locator('[data-book-segment="clearing"]');
    const trigger = narrative.getByRole('button', { name: 'Открыть записку', exact: true });

    await trigger.waitFor();
    await narrative.getByText(edit.trim()).waitFor();
    await checkPalette(reader, { background, text });
    await reader.waitForFunction((rgb) => {
      const active = document.querySelector('[data-book-segment="clearing"]');

      return active && getComputedStyle(active).borderTopColor === rgb;
    }, rgb);
    assert.equal(await trigger.evaluate((node) => getComputedStyle(node).textDecorationColor), rgb);

    if (base === 'light') {
      await reader.getByRole('button', { name: 'Настройки', exact: true }).click();
      const themes = reader.getByRole('group', { name: 'Темы оформления', exact: true });
      const authorTheme = themes.getByRole('button', { name: 'Тема произведения', exact: true });

      assert.equal(await authorTheme.getAttribute('aria-pressed'), 'true');
      await themes.getByRole('button', { name: 'Тёмная', exact: true }).click();
      await checkPalette(reader, { background: 'rgb(17, 17, 17)', text: 'rgb(130, 130, 130)' });
      assert.equal(await active.evaluate((node) => getComputedStyle(node).getPropertyValue('--accent')), '');
      await authorTheme.click();
      await checkPalette(reader, { background, text });
      assert.equal(await trigger.evaluate((node) => getComputedStyle(node).textDecorationColor), rgb);

      await themes.getByRole('button', { name: 'Тёмная', exact: true }).click();
      await reader.reload();
      await checkPalette(reader, { background, text });
    }

    await reader.close();
  }
});
