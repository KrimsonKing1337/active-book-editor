import type { Editor } from '@tiptap/core';

import { closeHistory } from '@tiptap/pm/history';
import { Selection } from '@tiptap/pm/state';

import type { BookTextActionAttributes } from '@active-book/types';

import { readActionParts, readActionSelection } from './actionSelection';
import { windowEditingKey } from './extensions';
import { getWindowPositions, windowRemoval } from './windowNodes';

type AssignWindow =
  | {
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

    const storyWindowOptions = { id: windowId, title: 'Новое окно' };
    const window = state.schema.nodes.storyWindow.create(storyWindowOptions, content);

    const pos = state.doc.content.size;

    transaction.insert(pos, window);

    const selection = Selection.near(transaction.doc.resolve(pos + 1));
    transaction.setSelection(selection);

    const transactionMetaOptions = { id: windowId, back: state.selection.getBookmark() };
    transaction.setMeta(windowEditingKey, transactionMetaOptions);
  } else {
    windowId = options.windowId;

    const windowPositions = getWindowPositions(state.doc);

    const target = windowPositions.find(({ attrs }) => {
      return attrs.id === windowId;
    });

    if (!target || selected.action?.windowId === windowId) {
      return;
    }
  }

  const { from, to } = selected.range;

  const type = state.schema.marks.textAction;
  const id = selected.action?.id ?? crypto.randomUUID();

  const attrs: BookTextActionAttributes = {
    id,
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

  const windowPositions = getWindowPositions(state.doc);

  const target = windowPositions.find(({ attrs }) => {
    return attrs.id === id;
  });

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
  const windowPositions = getWindowPositions(state.doc);

  const target = windowPositions.find(({ attrs }) => {
    return attrs.id === editing?.id;
  });

  const nextTitle = title.trim();

  if (!editor.isEditable || !target) {
    return;
  }

  if (!nextTitle || nextTitle === target.attrs.title) {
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

  const windowPositions = getWindowPositions(state.doc);

  const target = windowPositions.find(({ attrs }) => {
    return attrs.id === id;
  });

  if (!editor.isEditable || !target) {
    return;
  }

  const actionParts = readActionParts(state.doc);

  const references = actionParts.filter(({ attrs }) => {
    return attrs.windowId === id;
  });

  if (references.length && !removeActions) {
    return;
  }

  const transaction = closeHistory(state.tr);

  for (const referenceCur of references) {
    const {
      from,
      to,
      mark,
    } = referenceCur;

    transaction.removeMark(from, to, mark);
  }

  const deletePos = target.pos + target.node.nodeSize;

  transaction.delete(target.pos, deletePos);
  transaction.setMeta(windowRemoval, true);

  view.dispatch(transaction);
  view.focus();
};
