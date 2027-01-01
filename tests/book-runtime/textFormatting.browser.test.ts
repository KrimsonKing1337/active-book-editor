import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import type { Locator } from 'playwright';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';
import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

const readInlineStyle = (text: Locator) => text.evaluate((element) => {
  const {
    color,
    backgroundColor,
    fontFamily,
    fontSize,
    fontStyle,
    fontWeight,
  } = getComputedStyle(element);

  return {
    color,
    backgroundColor,
    fontFamily,
    fontSize,
    fontStyle,
    fontWeight,
  };
});

test('formats, saves, reopens and builds a fragment which follows the Reader text scale', async (context) => {
  const editor = await openMediaAuthor(context);
  const editable = editor.getByRole('textbox', { name: 'Текст страницы' });
  const sample = 'Formatted fragment';
  await editable.fill(sample);
  await editable.locator('p').filter({ hasText: sample }).waitFor();
  await editable.press('End');
  await editable.press('Shift+Home');
  await editor.waitForFunction((text) => getSelection()?.toString() === text, sample);
  await editor.keyboard.press('Control+Shift+S');
  await editable.locator('s').filter({ hasText: sample }).waitFor();

  await editor.getByRole('button', { name: 'Формат', exact: true }).click();
  const panel = editor.getByRole('group', { name: 'Формат', exact: true });

  await panel.locator('button[data-mark="strike"][aria-pressed="true"]').waitFor();
  await panel.getByRole('button', { name: 'Полужирный' }).click();
  await panel.getByRole('button', { name: 'Курсив' }).click();
  await panel.getByRole('button', { name: 'Подчёркнутый' }).click();

  const fillStyleField = async (label: string, value: string) => {
    const field = panel.getByRole('textbox', { name: label, exact: true });

    await field.fill(value);
    await field.press('Enter');
  };
  await fillStyleField('Цвет текста', '#aaccff');
  await fillStyleField('Цвет фона текста', '#224466');
  await fillStyleField('Размер шрифта (px)', '28');
  await panel.getByRole('combobox', { name: 'Гарнитура' }).selectOption('monospace');
  await panel.getByRole('button', { name: 'К тексту' }).click();

  const editedText = editable.locator('span[data-book-resolved-style]').filter({ hasText: sample });
  const authoredStyle = await readInlineStyle(editedText);
  assert.equal(authoredStyle.color, 'rgb(170, 204, 255)');
  assert.equal(authoredStyle.backgroundColor, 'rgb(34, 68, 102)');
  assert.equal(authoredStyle.fontSize, '28px');
  assert.match(authoredStyle.fontFamily, /monospace/u);
  assert.equal(authoredStyle.fontStyle, 'italic');
  assert.equal(authoredStyle.fontWeight, '700');
  assert.equal(await editable.locator('s').evaluate((element) => getComputedStyle(element).textDecorationLine),
    'line-through');
  assert.equal(await editable.locator('u').evaluate((element) => getComputedStyle(element).textDecorationLine),
    'underline');

  const book = await saveMediaAuthor(editor);
  const run = book.pages[0].document.content?.[0].content?.[0];
  assert.equal(run?.text, sample);
  assert.deepEqual(run?.marks?.map(({ type }) => type), [
    'bold',
    'italic',
    'strike',
    'underline',
    'textStyle',
  ]);
  assert.deepEqual(run?.marks?.at(-1)?.attrs, {
    presetId: null,
    overrides: {
      color: '#aaccff',
      backgroundColor: '#224466',
      fontSize: 28,
      fontFamily: 'monospace',
    },
  });

  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await editedText.waitFor();
  assert.deepEqual(await saveMediaAuthor(editor), book);
  assert.deepEqual(await readInlineStyle(editedText), authoredStyle);

  await editor.getByRole('button', { name: 'Собрать книгу', exact: true }).click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();
  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin });
  const fragment = reader.locator('#narrative strong em s u span').filter({ hasText: sample });
  await fragment.waitFor();
  assert.deepEqual(await readInlineStyle(fragment), authoredStyle);

  await reader.getByRole('button', { name: 'Увеличить размер текста', exact: true }).click();
  await reader.waitForFunction(() => {
    const element = document.querySelector('#narrative strong em s u span');

    return element && parseFloat(getComputedStyle(element).fontSize) > 28;
  });
  const scaledStyle = await readInlineStyle(fragment);
  assert.equal(scaledStyle.color, authoredStyle.color);
  assert.equal(scaledStyle.backgroundColor, authoredStyle.backgroundColor);
  await reader.getByRole('button', { name: 'Уменьшить размер текста', exact: true }).click();
  await reader.waitForFunction(() => {
    const element = document.querySelector('#narrative strong em s u span');

    return element && getComputedStyle(element).fontSize === '28px';
  });
});
