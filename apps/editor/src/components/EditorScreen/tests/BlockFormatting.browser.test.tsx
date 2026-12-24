import { Editor } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { cleanup, render } from '@testing-library/react';
import {
  afterEach,
  expect,
  test,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { TextFormatting } from '../components/TextFormatting';
import { editorExtensions } from '../utils';

let editor: Editor;

const mount = (content: string) => {
  editor = new Editor({
    extensions: editorExtensions,
    content,
    onContentError: () => {},
  });

  render(
    <>
      <TextFormatting editor={editor} disabled={false} />
      <EditorContent editor={editor} />
    </>,
  );
};

const openFormat = async () => {
  await page.getByRole('button', { name: 'Формат', exact: true }).click();

  return page.getByRole('group', { name: 'Формат', exact: true });
};

const moveToTextEnd = (text: string) => {
  let position = -1;

  editor.state.doc.descendants((node, pos) => {
    if (node.text === text) {
      position = pos + node.nodeSize;
    }
  });

  expect(position).toBeGreaterThan(0);
  editor.commands.setTextSelection(position);
};

afterEach(() => {
  cleanup();
  editor.destroy();
});

test('changes selected block types and alignments without dropping marks, selection or history', async () => {
  mount(
    '<p style="text-align:right"><a href="https://example.com">First</a></p>' +
    '<h1><strong><span data-book-text-style=\'{"presetId":null,"overrides":{"color":"#884422"}}\'>' +
    'Second</span></strong></h1>',
  );
  editor.commands.selectAll();
  const { from, to } = editor.state.selection;
  const format = await openFormat();
  const kind = format.getByRole('combobox', { name: 'Тип блока' });
  const align = format.getByRole('combobox', { name: 'Выравнивание' });
  await expect.element(kind).toHaveValue('mixed');
  await expect.element(align).toHaveValue('mixed');

  await kind.selectOptions('h2');
  expect(editor.getHTML()).toContain('<h2 style="text-align: right;">');
  expect(editor.view.dom.querySelectorAll('h2')).toHaveLength(2);
  expect(editor.view.dom.querySelector('h2 a')?.getAttribute('href')).toBe('https://example.com');
  expect(editor.view.dom.querySelector('h2 strong span')?.getAttribute('data-book-text-style'))
    .toBe('{"presetId":null,"overrides":{"color":"#884422"}}');
  expect(editor.state.selection).toMatchObject({ from, to });

  for (const alignment of [
    'left',
    'center',
    'right',
    'justify',
  ]) {
    await align.selectOptions(alignment);
    await expect.element(align).toHaveValue(alignment);

    for (const heading of editor.view.dom.querySelectorAll('h2')) {
      expect(getComputedStyle(heading).textAlign).toBe(alignment);
    }
  }

  await kind.selectOptions('paragraph');
  expect(editor.view.dom.querySelectorAll('p')).toHaveLength(2);
  expect(editor.view.dom.querySelector('p')?.style.textAlign).toBe('justify');
  expect(editor.commands.undo()).toBe(true);
  expect(editor.view.dom.querySelectorAll('h2')).toHaveLength(2);
  expect(editor.commands.redo()).toBe(true);
  expect(editor.view.dom.querySelectorAll('p')).toHaveLength(2);
  await align.selectOptions('');
  expect(editor.view.dom.querySelector('p')?.style.textAlign).toBe('');
});

test('wraps headings and paragraphs, switches list kind and edits nested items with native keys', async () => {
  mount('<h1><strong>One</strong></h1><p style="text-align:center"><em>Two</em></p>');
  editor.commands.selectAll();
  const format = await openFormat();
  await format.getByRole('button', { name: 'Маркированный список' }).click();
  expect(editor.getHTML()).toContain('<li><p><strong>One</strong></p></li>');
  expect(editor.getHTML()).toContain('<li><p style="text-align: center;"><em>Two</em></p></li>');
  await format.getByRole('button', { name: 'Нумерованный список' }).click();
  expect(editor.view.dom.querySelectorAll('ol > li')).toHaveLength(2);

  moveToTextEnd('Two');
  const indent = format.getByRole('button', { name: 'Увеличить отступ' });
  await indent.click();
  expect(editor.view.dom.querySelector('ol ol em')?.textContent).toBe('Two');
  expect(editor.commands.undo()).toBe(true);
  expect(editor.view.dom.querySelector('ol ol')).toBeNull();
  expect(editor.commands.redo()).toBe(true);
  await format.getByRole('button', { name: 'К тексту' }).click();

  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  expect(editor.view.dom.querySelectorAll('ol > li')).toHaveLength(2);
  expect(editor.view.dom.querySelector('ol ol')).toBeNull();
  await userEvent.keyboard('{Tab}');
  expect(editor.view.dom.querySelector('ol ol em')?.textContent).toBe('Two');
  await userEvent.keyboard('{Enter}Three');
  expect(editor.view.dom.querySelectorAll('ol ol > li')).toHaveLength(2);
  expect(editor.view.dom.querySelector('ol ol li:last-child')?.textContent).toBe('Three');
});

test('formats text in a slide and rejects unsupported HTML in list items', async () => {
  mount('<section data-type="carousel"><section data-type="carouselSlide"><p>Slide text</p></section></section>');
  moveToTextEnd('Slide text');
  const format = await openFormat();
  await format.getByRole('combobox', { name: 'Выравнивание' }).selectOptions('right');
  await format.getByRole('button', { name: 'Маркированный список' }).click();

  const list = editor.view.dom.querySelector('[data-type="carouselSlide"] ul');
  expect(list?.querySelector<HTMLParagraphElement>('li > p')?.style.textAlign).toBe('right');
  expect(list?.textContent).toBe('Slide text');

  const before = editor.getJSON();
  const invalidList = '<ul><li>Text<active-book-component name="Counter"></active-book-component></li></ul>';
  expect(editor.commands.setContent(invalidList)).toBe(false);
  expect(editor.commands.setContent('<li><p>Orphan item</p></li>')).toBe(false);

  editor.commands.selectAll();
  expect(editor.commands.toggleOrderedList()).toBe(false);
  expect(editor.getJSON()).toEqual(before);
});

test('uses the standard ordered list input rule and exits the list on an empty item', async () => {
  mount('<p></p>');
  editor.view.focus();
  await userEvent.keyboard('3. First{Enter}');
  expect(editor.view.dom.querySelector('ol')?.start).toBe(3);
  expect(editor.view.dom.querySelectorAll('ol > li')).toHaveLength(2);
  await userEvent.keyboard('{Enter}Outside');
  expect(editor.view.dom.querySelector('ol')?.textContent).toBe('First');
  expect(editor.view.dom.querySelector(':scope > p')?.textContent).toBe('Outside');
});
