import { Editor } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { page, userEvent } from 'vitest/browser';

import { editorExtensions } from '@components/EditorScreen/utils';

import { WindowAuthoring } from '../WindowAuthoring';

let editor: Editor;

const mount = (content: string) => {
  editor = new Editor({
    extensions: editorExtensions,
    content,
    onContentError: () => {},
  });

  render(
    <>
      <WindowAuthoring editor={editor} disabled={false} />
      <EditorContent editor={editor} />
    </>,
  );
};

const control = (name: string) => page.getByRole('button', { name, exact: true });
const windowBody = () => document.querySelector<HTMLElement>('.tiptap > [data-story-window]');
const windowLocator = () => page.elementLocator(windowBody()!);

afterEach(() => {
  cleanup();
  editor.destroy();
});

test('creates one formatted action and window atomically, then edits and deletes shared references', async () => {
  mount('<p><strong>Alpha </strong><em>beta</em></p><p>Second</p>');
  const original = editor.getJSON();

  editor.commands.setTextSelection({ from: 1, to: 11 });
  await control('Действия текста').click();
  await control('Новое окно по выделению').click();
  await expect.element(windowLocator()).toBeVisible();
  await expect.element(page.getByText('Alpha', { exact: true })).not.toBeVisible();

  const created = editor.getJSON();
  const [first, second] = created.content?.[0].content ?? [];
  const action = first.marks?.find(({ type }) => type === 'textAction');

  expect(action?.attrs?.type).toBe('openWindow');
  expect(second.marks).toContainEqual(action);
  expect(first.marks).toContainEqual({ type: 'bold' });
  expect(second.marks).toContainEqual({ type: 'italic' });
  expect(created.content?.[2].attrs?.id).toBe(action?.attrs?.windowId);

  editor.commands.insertContent('Window body');
  expect(editor.getJSON()).not.toEqual(created);
  expect(editor.commands.undo()).toBe(true);
  expect(editor.getJSON()).toEqual(created);
  expect(editor.commands.undo()).toBe(true);
  expect(editor.getJSON()).toEqual(original);
  expect(editor.commands.redo()).toBe(true);
  expect(editor.getJSON()).toEqual(created);
  expect(editor.commands.redo()).toBe(true);
  await expect.element(windowLocator()).toHaveTextContent('Window body');
  await expect.element(windowLocator()).toBeVisible();

  await page.getByRole('textbox', { name: 'Заголовок окна' }).fill('Edited title');
  await control('Сохранить заголовок').click();
  await control('К тексту страницы').click();
  await expect.element(windowLocator()).not.toBeVisible();

  const pos = editor.state.doc.child(0).nodeSize + 1;

  editor.commands.setTextSelection({ from: pos, to: pos + 'Second'.length });
  await control('Действия текста').click();
  await control('Назначить действие').click();
  const withReferences = editor.getJSON();

  expect(withReferences.content?.[1].content?.[0].marks?.[0].attrs?.windowId).toBe(action?.attrs?.windowId);
  await control('Удалить окно').click();
  await expect.element(control('Удалить окно и все действия (2)')).toBeVisible();
  await control('Отмена удаления').click();
  expect(editor.getJSON()).toEqual(withReferences);

  await control('Удалить окно').click();
  await control('Удалить окно и все действия (2)').click();
  expect(windowBody()).toBeNull();
  expect(editor.getJSON()).toEqual(original);
  expect(editor.commands.undo()).toBe(true);
  expect(editor.getJSON()).toEqual(withReferences);
});

test('blocks link and cross-block assignments, and edits whole actions from within the phrase', async () => {
  mount('<p><a href="https://example.com">Link</a> One</p><p>Two</p>');
  const create = control('Новое окно по выделению');

  editor.commands.setTextSelection({ from: 1, to: 5 });
  await control('Действия текста').click();
  await expect.element(create).toBeDisabled();
  editor.commands.setTextSelection({ from: 6, to: 12 });
  await expect.element(create).toBeDisabled();
  editor.commands.setTextSelection({ from: 6, to: 9 });
  await create.click();
  await control('К тексту страницы').click();
  editor.commands.setTextSelection({ from: 11, to: 14 });
  await control('Действия текста').click();
  await create.click();
  await page.getByRole('textbox', { name: 'Заголовок окна' }).fill('Second window');
  await control('Сохранить заголовок').click();
  await control('К тексту страницы').click();

  editor.commands.setTextSelection(7);
  await control('Действия текста').click();
  const secondWindow = page.getByRole('option', { name: 'Second window', exact: true });

  await page.getByRole('combobox', { name: 'Окно страницы' }).selectOptions(secondWindow);
  await control('Изменить действие').click();
  const retargeted = editor.getJSON();
  const action = retargeted.content?.[0].content?.[2].marks?.find(({ type }) => type === 'textAction');

  expect(action?.attrs?.windowId).toBe(retargeted.content?.[3].attrs?.id);
  await control('Удалить действие').click();
  expect(editor.getJSON().content?.[0].content?.[0].marks?.[0].type).toBe('link');
  expect(editor.getJSON().content?.[0].content?.[1]).toMatchObject({ text: ' One' });
  expect(editor.getJSON().content?.[0].content?.[1].marks).toBeUndefined();
  expect(editor.getJSON().content).toHaveLength(4);

  const beforeDeletion = editor.getJSON();
  const firstWindow = page.getByRole('option', { name: 'Новое окно', exact: true });

  await page.getByRole('combobox', { name: 'Окно страницы' }).selectOptions(firstWindow);
  await expect.element(control('Удалить действие')).toBeDisabled();
  await expect.element(control('Удалить окно')).toBeEnabled();
  await control('Удалить окно').click();
  expect(editor.getJSON().content).toEqual([
    ...beforeDeletion.content!.slice(0, 2),
    beforeDeletion.content![3],
  ]);
  expect(editor.commands.undo()).toBe(true);
  expect(editor.getJSON()).toEqual(beforeDeletion);
});

test('protects definitions from accidental deletion and limits select-all to the visible scope', async () => {
  mount('<p>Action</p>');
  editor.commands.setTextSelection({ from: 1, to: 7 });
  await control('Действия текста').click();
  await control('Новое окно по выделению').click();
  editor.commands.insertContent('Window body');
  const before = editor.getJSON();

  await control('К тексту страницы').click();
  editor.view.dispatch(editor.state.tr.delete(0, editor.state.doc.content.size));
  expect(editor.getJSON()).toEqual(before);
  editor.commands.setTextSelection(3);
  await userEvent.keyboard('{Control>}a{/Control}');
  expect(editor.state.selection.to).toBe(7);
  await control('Действия текста').click();
  await control('Редактировать окно').click();

  const component = editor.schema.nodes.coreComponent.create({ name: 'Counter' });
  const insertComponent = editor.state.tr.replaceSelectionWith(component);

  expect(insertComponent.docChanged).toBe(true);
  editor.view.dispatch(insertComponent);
  expect(editor.getJSON()).toEqual(before);

  await userEvent.keyboard('{Control>}a{/Control}');

  const { from, to } = editor.state.selection;

  expect(editor.state.doc.textBetween(from, to)).toBe('Window body');
  editor.commands.toggleBold();

  const copied = editor.view.serializeForClipboard(editor.state.selection.content());

  expect(copied.dom.innerHTML).toContain('<strong>Window body</strong>');
  expect(copied.dom.innerHTML).not.toContain('storyWindow');
  expect(copied.text).toBe('Window body');
});
