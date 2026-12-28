import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import type { BookDocument } from '@active-book/book-builder/book';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

const presetId = 'ab.preset.action';
const preset = { type: 'textStyle', attrs: { presetId, overrides: {} } };
const firstText = 'Open\u00a0the';
const secondText = 'Same window';
const presetOnly = 'Styled without an action';
const title = 'Reader note';
const body = 'Formatted window body';

const source: BookDocument = {
  type: 'book',
  effectFolders: [],
  effects: [],
  textPresets: [
    {
      id: presetId,
      name: 'Триггер',
      style: { color: '#65B7FF' },
    },
  ],
  pages: [
    {
      id: 'notes',
      document: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: firstText,
                marks: [{ type: 'bold' }, preset],
              },
              { type: 'hardBreak' },
              {
                type: 'text',
                text: 'note',
                marks: [{ type: 'italic' }],
              },
            ],
          },
          { type: 'paragraph', content: [{ type: 'text', text: secondText }] },
          { type: 'paragraph', content: [
            {
              type: 'text',
              text: presetOnly,
              marks: [preset],
            },
          ] },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Ordinary link',
                marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
              },
            ],
          },
        ],
      },
    },
    {
      id: 'next',
      document: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Next page' }] }] },
    },
  ],
};

test('authors, reopens and builds a shared window with formatted keyboard triggers', async (context) => {
  const editor = await openMediaAuthor(context);
  const editorButton = (name: string) => editor.getByRole('button', { name, exact: true });
  const sourceJson = JSON.stringify(source);

  await editor.evaluate(async (data) => {
    const root = await navigator.storage.getDirectory();
    const project = await root.getDirectoryHandle('media-authoring');
    const book = await project.getFileHandle('book.json');
    const writer = await book.createWritable();

    await writer.write(data);
    await writer.close();
  }, sourceJson);

  await editorButton('Открыть проект').click();
  const narrative = editor.locator('.tiptap');

  await narrative.locator(':scope > p').filter({ hasText: firstText }).selectText();
  await editorButton('Действия текста').click();
  await editorButton('Новое окно по выделению').click();
  const visibleWindow = narrative.locator(':scope > [data-story-window-visible]');
  const windowBody = visibleWindow.locator('p');

  await windowBody.click();
  await editor.keyboard.insertText(body);
  await windowBody.selectText();
  await editor.keyboard.press('Control+b');
  await visibleWindow.locator('strong').filter({ hasText: body }).waitFor();
  await editor.getByRole('textbox', { name: 'Заголовок окна' }).fill(title);
  await editorButton('Сохранить заголовок').click();
  await editorButton('К тексту страницы').click();
  await visibleWindow.waitFor({ state: 'detached' });

  await narrative.getByText(secondText, { exact: true }).selectText();
  await editorButton('Действия текста').click();
  await editorButton('Назначить действие').click();
  const saved = await saveMediaAuthor(editor);
  const pageNodes = saved.pages[0].document.content ?? [];
  const window = pageNodes.at(-1);
  const firstMarks = pageNodes[0].content?.[0].marks;
  const firstAction = firstMarks?.find(({ type }) => type === 'textAction');
  const secondAction = pageNodes[1].content?.[0].marks?.find(({ type }) => type === 'textAction');

  assert.equal(window?.type, 'storyWindow');
  assert.equal(window.attrs?.title, title);
  assert.ok(firstAction && secondAction);
  assert.notEqual(firstAction.attrs?.id, secondAction.attrs?.id);
  assert.equal(firstAction.attrs?.windowId, window.attrs?.id);
  assert.equal(secondAction.attrs?.windowId, window.attrs?.id);
  assert.equal(firstMarks?.find(({ type }) => type === 'textStyle')?.attrs?.presetId, presetId);
  assert.ok(pageNodes[2].content?.[0].marks?.every(({ type }) => type !== 'textAction'));

  await editorButton('Открыть проект').click();
  await editorButton('Действия текста').click();
  await editorButton('Редактировать окно').click();
  await visibleWindow.getByText(body, { exact: true }).waitFor();
  await editorButton('К тексту страницы').click();
  assert.deepEqual(await saveMediaAuthor(editor), saved);
  await editorButton('Собрать книгу').click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();
  await editor.close();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });
  const pageContent = reader.locator('[data-page-content-id="notes"]');
  const first = pageContent.getByRole('button', { name: 'Open the note', exact: true });
  const second = pageContent.getByRole('button', { name: secondText, exact: true });
  const dialog = reader.getByRole('dialog', { name: title, exact: true });

  await first.waitFor();
  assert.equal(await first.textContent(), `${firstText}note`);
  assert.equal(await first.locator('br').count(), 1);
  assert.equal(await first.locator('strong').textContent(), firstText);
  assert.equal(await first.locator('em').textContent(), 'note');
  assert.equal(await pageContent.getByRole('button').count(), 2);
  const link = pageContent.getByRole('link', { name: 'Ordinary link' });

  assert.equal(await link.getAttribute('href'), 'https://example.com');
  assert.equal(await pageContent.getByText(body, { exact: true }).count(), 0);

  const historyLength = await reader.evaluate(() => history.length);
  const openings = [
    { trigger: first, key: 'Enter' },
    { trigger: second, key: 'Space' },
    { trigger: first, key: null },
  ];

  for (const { trigger, key } of openings) {
    if (key) {
      await trigger.press(key);
    } else {
      await trigger.click();
    }

    await dialog.locator('strong').filter({ hasText: body }).waitFor();
    assert.equal(await reader.getByRole('dialog').count(), 1);
    await reader.keyboard.press('Tab');
    assert.ok(await dialog.evaluate((node) => node.contains(document.activeElement)));
    await reader.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await reader.waitForFunction((node) => document.activeElement === node, await trigger.elementHandle());
  }

  assert.equal(await reader.evaluate(() => history.length), historyLength + 1);
  await second.click();
  await dialog.waitFor();
  await reader.evaluate(() => history.back());
  await dialog.waitFor({ state: 'detached' });
  await reader.locator('#narrative').focus();
  await reader.keyboard.press('ArrowRight');
  await reader.getByText('Next page', { exact: true }).waitFor();
  assert.equal(await reader.getByRole('dialog').count(), 0);
});
