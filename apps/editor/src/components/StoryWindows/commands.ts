
import type { Editor } from '@tiptap/core';

import { closeHistory } from '@tiptap/pm/history';
import { Selection } from '@tiptap/pm/state';

import type { BookTextActionAttributes } from '@active-book/types';

import { readActionParts, readActionSelection } from './actionSelection';
import { windowEditingKey } from './extensions';
import { getWindowPositions, windowRemoval } from './windowNodes';

type AssignWindow = {
  windowId: string;
} | {
  create: true;
};

export const assignWindow = (editor: Editor, options: AssignWindow): void => {
  const { state, view } = editor;
  const selected = readActionSelection(state);

  if (!editor.isEditable || !selected) {
    return;
  }

  const transaction = closeHistory(state.tr);
  let windowId: string;

  if ('create' in options) {
    windowId = crypto.randomUUID();

    const content = state.schema.nodes.paragraph.create();
    const window = state.schema.nodes.storyWindow.create({ id: windowId, title: 'Новое окно' }, content);
    const pos = state.doc.content.size;

    transaction.insert(pos, window);
    transaction.setSelection(Selection.near(transaction.doc.resolve(pos + 1)));
    transaction.setMeta(windowEditingKey, { id: windowId, back: state.selection.getBookmark() });
  } else {
    windowId = options.windowId;

    const target = getWindowPositions(state.doc).find(({ attrs }) => attrs.id === windowId);

    if (!target || selected.action?.windowId === windowId) {
      return;
    }
  }

  const { from, to } = selected.range;
  const type = state.schema.marks.textAction;
  const attrs: BookTextActionAttributes = {
    id: selected.action?.id ?? crypto.randomUUID(),
    type: 'openWindow',
    windowId,
  };

  transaction.addMark(from, to, type.create(attrs));

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export const clearTextAction = (editor: Editor): void => {
  const { state, view } = editor;
  const selected = readActionSelection(state);

  if (!editor.isEditable || !selected?.action) {
    return;
  }

  const { from, to } = selected.range;
  const transaction = closeHistory(state.tr);

  transaction.removeMark(from, to, state.schema.marks.textAction);

  view.dispatch(transaction);
  view.focus();
};

export const editStoryWindow = (editor: Editor, id: string): void => {
  const { state, view } = editor;
  const target = getWindowPositions(state.doc).find(({ attrs }) => attrs.id === id);

  if (!editor.isEditable || !target) {
    return;
  }

  const transaction = state.tr;
  const selection = Selection.near(state.doc.resolve(target.pos + 1));

  transaction.setMeta(windowEditingKey, { id, back: state.selection.getBookmark() });
  transaction.setSelection(selection);

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export const finishStoryWindow = ({ state, view }: Editor): void => {
  const editing = windowEditingKey.getState(state);

  if (!editing) {
    return;
  }

  const transaction = state.tr;

  transaction.setMeta(windowEditingKey, null);
  transaction.setSelection(editing.back.resolve(state.doc));

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export const renameStoryWindow = (editor: Editor, title: string): void => {
  const { state, view } = editor;
  const editing = windowEditingKey.getState(state);
  const target = getWindowPositions(state.doc).find(({ attrs }) => attrs.id === editing?.id);
  const nextTitle = title.trim();

  if (!editor.isEditable || !target || !nextTitle || nextTitle === target.attrs.title) {
    return;
  }

  const transaction = closeHistory(state.tr);

  transaction.setNodeAttribute(target.pos, 'title', nextTitle);

  view.dispatch(transaction);
  view.focus();
};

type DeleteWindow = {
  id: string;
  removeActions: boolean;
};

export const deleteStoryWindow = (editor: Editor, { id, removeActions }: DeleteWindow): void => {
  const { state, view } = editor;
  const target = getWindowPositions(state.doc).find(({ attrs }) => attrs.id === id);

  if (!editor.isEditable || !target) {
    return;
  }

  const references = readActionParts(state.doc).filter(({ attrs }) => attrs.windowId === id);

  if (references.length && !removeActions) {
    return;
  }

  const transaction = closeHistory(state.tr);

  for (const {
    from,
    to,
    mark,
  } of references) {
    transaction.removeMark(from, to, mark);
  }

  transaction.delete(target.pos, target.pos + target.node.nodeSize);
  transaction.setMeta(windowRemoval, true);

  view.dispatch(transaction);
  view.focus();
};
