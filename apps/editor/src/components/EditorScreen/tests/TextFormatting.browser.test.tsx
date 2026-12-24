import { Editor } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { cleanup, render } from '@testing-library/react';
import {
  afterEach,
  expect,
  test,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { TextFormatting } from '../components/TextFormatting/TextFormatting';
import { editorExtensions } from '../utils';

let editor: Editor;

const mountFormatting = (content: string) => {
  editor = new Editor({
    extensions: editorExtensions,
    content,
    editorProps: { attributes: { role: 'textbox', 'aria-label': 'Текст страницы' } },
  });

  render(
    <>
      <TextFormatting editor={editor} disabled={false} />
      <EditorContent editor={editor} />
    </>,
  );
};

const openTools = async () => {
  await page.getByRole('button', { name: 'Формат', exact: true }).click();

  return page.getByRole('group', { name: 'Формат', exact: true });
};

afterEach(() => {
  cleanup();
  editor.destroy();
});

test('uses the existing marks and lets a mixed selection apply then remove each one', async () => {
  mountFormatting('<p><strong><em><u><s>Alpha</s></u></em></strong> beta</p>');
  editor.commands.setTextSelection({ from: 1, to: 11 });
  const tools = await openTools();

  for (const label of [
    'Полужирный',
    'Курсив',
    'Подчёркнутый',
    'Зачёркнутый',
  ]) {
    const control = tools.getByRole('button', { name: label, exact: true });

    await expect.element(control).toHaveAttribute('aria-pressed', 'mixed');
    await control.click();
    await expect.element(control).toHaveAttribute('aria-pressed', 'true');
    await control.click();
    await expect.element(control).toHaveAttribute('aria-pressed', 'false');
  }

  expect(editor.state.selection.from).toBe(1);
  expect(editor.state.selection.to).toBe(11);
  expect(editor.getHTML()).toBe('<p>Alpha beta</p>');
  expect(editor.commands.undo()).toBe(true);
  expect(editor.getHTML()).toBe('<p><s>Alpha beta</s></p>');
  expect(editor.commands.redo()).toBe(true);
  expect(editor.getHTML()).toBe('<p>Alpha beta</p>');
});

test('merges local styles on the selected text and clears formatting without removing links', async () => {
  const source = '<p><a href="https://example.com/">' +
    '<span data-book-text-style=\'{"presetId":null,"overrides":{"fontSize":18,"color":"#880000"}}\'>' +
    'ab</span>cd</a> ef</p>';
  mountFormatting(source);
  editor.commands.setTextSelection({ from: 2, to: 5 });
  const tools = await openTools();
  const color = tools.getByRole('textbox', { name: 'Цвет текста', exact: true });
  const background = tools.getByRole('textbox', { name: 'Цвет фона текста', exact: true });
  const size = tools.getByRole('textbox', { name: 'Размер шрифта (px)', exact: true });
  const font = tools.getByRole('combobox', { name: 'Гарнитура' });

  await expect.element(color).toHaveAttribute('placeholder', 'Разные значения');
  await expect.element(size).toHaveAttribute('placeholder', 'Разные значения');
  await color.fill('url(example.png)');
  await userEvent.keyboard('{Enter}');
  await expect.element(color).toHaveAttribute('aria-invalid', 'true');
  await color.fill('#2244aa');
  await userEvent.keyboard('{Enter}');
  await expect.element(color).toHaveValue('#2244aa');
  expect(editor.getJSON().content?.[0].content?.[1].marks).toContainEqual({
    type: 'textStyle',
    attrs: { presetId: null, overrides: { color: '#2244aa', fontSize: 18 } },
  });

  await background.fill('#ffeebb');
  await userEvent.keyboard('{Enter}');
  await size.fill('120');
  await userEvent.keyboard('{Enter}');
  await expect.element(size).toHaveAttribute('aria-invalid', 'true');
  await size.fill('24');
  await userEvent.keyboard('{Enter}');
  await font.selectOptions('serif');
  await expect.element(font).toHaveValue('serif');

  const combined = editor.getJSON();
  const runs = combined.content?.[0].content;
  expect(runs?.[0]).toMatchObject({ text: 'a' });
  expect(runs?.[1]).toMatchObject({ text: 'bcd' });
  expect(runs?.[1].marks).toContainEqual({
    type: 'textStyle',
    attrs: { presetId: null, overrides: {
      color: '#2244aa',
      backgroundColor: '#ffeebb',
      fontSize: 24,
      fontFamily: 'serif',
    } },
  });

  await tools.getByRole('button', { name: 'Снять цвет текста', exact: true }).click();
  await tools.getByRole('button', { name: 'Снять цвет фона текста', exact: true }).click();
  await tools.getByRole('button', { name: 'Снять размер шрифта (px)', exact: true }).click();
  await font.selectOptions('');
  expect(editor.getJSON().content?.[0].content?.[1].marks?.map(({ type }) => type)).toEqual(['link']);
  expect(editor.getJSON().content?.[0].content?.[0].marks?.map(({ type }) => type))
    .toEqual(['link', 'textStyle']);

  editor.commands.setTextSelection({ from: 1, to: 5 });
  await background.fill('red');
  await userEvent.keyboard('{Enter}');
  await expect.element(background).toHaveAttribute('aria-invalid', 'true');
  await tools.getByRole('button', { name: 'Сбросить форматирование', exact: true }).click();
  await expect.element(background).toHaveValue('');
  expect(editor.getHTML()).toContain('<a ');
  expect(editor.getHTML()).not.toContain('data-book-text-style');

  editor.commands.setContent(combined);
  editor.commands.setContent(editor.getHTML());
  expect(editor.getJSON()).toEqual(combined);
});

test('formats new typing at the caret and supports keyboard shortcuts and reset', async () => {
  mountFormatting('<p></p>');
  const tools = await openTools();
  const size = tools.getByRole('textbox', { name: 'Размер шрифта (px)', exact: true });
  await size.fill('30');
  await userEvent.keyboard('{Enter}');
  await tools.getByRole('button', { name: 'К тексту', exact: true }).click();
  const editable = page.getByRole('textbox', { name: 'Текст страницы', exact: true });
  await expect.element(editable).toHaveFocus();
  await userEvent.keyboard('{Control>}b{/Control}{Control>}i{/Control}{Control>}u{/Control}');
  await userEvent.keyboard('{Control>}{Shift>}S{/Shift}{/Control}');
  await userEvent.keyboard('New');
  const text = editor.getJSON().content?.[0].content?.[0];
  expect(text?.marks?.map(({ type }) => type)).toEqual([
    'bold',
    'italic',
    'strike',
    'underline',
    'textStyle',
  ]);
  expect(text?.marks?.at(-1)?.attrs).toEqual({ presetId: null, overrides: { fontSize: 30 } });

  await userEvent.keyboard('{Control>}\\{/Control}');
  await userEvent.keyboard(' plain');
  expect(editor.getJSON().content?.[0].content?.at(-1)).toEqual({ type: 'text', text: ' plain' });
});

test('serializes the existing inline styles when copying formatted text', () => {
  const source = '<p><span data-book-text-style=\'{"presetId":null,"overrides":' +
    '{"color":"#2244AA","backgroundColor":"#FFEEBB","fontSize":24,"fontFamily":"serif"}}\'>Text</span></p>';

  mountFormatting(source);
  editor.commands.setTextSelection({ from: 1, to: 5 });

  const fragment = editor.state.selection.content();
  const { dom } = editor.view.serializeForClipboard(fragment);
  const span = dom.querySelector<HTMLElement>('[data-book-text-style]');

  expect(span?.style.color).toBe('rgb(34, 68, 170)');
  expect(span?.style.backgroundColor).toBe('rgb(255, 238, 187)');
  expect(span?.style.fontSize).toContain('24px');
  expect(span?.style.fontFamily).toContain('Georgia');

  editor.commands.setContent(dom.innerHTML);

  const mark = editor.getJSON().content?.[0].content?.[0].marks?.[0];

  expect(mark?.attrs).toEqual({
    presetId: null,
    overrides: {
      color: '#2244AA',
      backgroundColor: '#FFEEBB',
      fontSize: 24,
      fontFamily: 'serif',
    },
  });
});
