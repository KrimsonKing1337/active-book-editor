import type { Editor } from '@tiptap/core';

import { closeHistory } from '@tiptap/pm/history';
import { Selection } from '@tiptap/pm/state';

import type { BookAudioTextAction, BookTextActionAttributes } from '@active-book/types';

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

  const actionSelection = readActionSelection(state);

  if (!editor.isEditable || !actionSelection) {
    return;
  }

  const transaction = closeHistory(state.tr);

  let windowId: string;

  if ('create' in options) {
    windowId = crypto.randomUUID();

    const content = state.schema.nodes.paragraph.create();

    const windowAttrs = { id: windowId, title: 'Новое окно' };
    const window = state.schema.nodes.storyWindow.create(windowAttrs, content);

    const pos = state.doc.content.size;

    transaction.insert(pos, window);

    const selection = Selection.near(transaction.doc.resolve(pos + 1));
    transaction.setSelection(selection);

    const editingState = { id: windowId, returnSelection: state.selection.getBookmark() };
    transaction.setMeta(windowEditingKey, editingState);
  } else {
    windowId = options.windowId;

    const windowPositions = getWindowPositions(state.doc);

    const windowPosition = windowPositions.find(({ attrs }) => {
      return attrs.id === windowId;
    });

    const action = actionSelection.action;
    const isAssigned = action?.type === 'openWindow' && action.windowId === windowId;

    if (!windowPosition || isAssigned) {
      return;
    }
  }

  const { from, to } = actionSelection.range;

  const actionMarkType = state.schema.marks.textAction;
  const actionId = actionSelection.action?.id ?? crypto.randomUUID();

  const attrs: BookTextActionAttributes = {
    id: actionId,
    type: 'openWindow',
    windowId,
  };

  transaction.addMark(from, to, actionMarkType.create(attrs));

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export type AssignAudioActionAudio = Pick<BookAudioTextAction, 'effectId' | 'command'>;

export const assignAudioAction = (editor: Editor, audio: AssignAudioActionAudio): void => {
  const { state, view } = editor;

  const selection = readActionSelection(state);

  if (!editor.isEditable || !selection) {
    return;
  }

  const current = selection.action;

  const isSameAction = current?.type === 'audio'
    && current.effectId === audio.effectId
    && current.command === audio.command;

  if (isSameAction) {
    return;
  }

  const id = current?.id ?? crypto.randomUUID();

  const attrs: BookAudioTextAction = {
    id,
    type: 'audio',
    ...audio,
  };

  const mark = state.schema.marks.textAction.create(attrs);
  const transaction = closeHistory(state.tr);

  transaction.addMark(selection.range.from, selection.range.to, mark);

  view.dispatch(transaction);
  view.focus();
};

export const clearTextAction = (editor: Editor): void => {
  const { state, view } = editor;

  const actionSelection = readActionSelection(state);

  if (!editor.isEditable || !actionSelection?.action) {
    return;
  }

  const { from, to } = actionSelection.range;

  const transaction = closeHistory(state.tr);

  transaction.removeMark(from, to, state.schema.marks.textAction);

  view.dispatch(transaction);
  view.focus();
};

export const editStoryWindow = (editor: Editor, id: string): void => {
  const { state, view } = editor;

  const windowPositions = getWindowPositions(state.doc);

  const windowPosition = windowPositions.find(({ attrs }) => {
    return attrs.id === id;
  });

  if (!editor.isEditable || !windowPosition) {
    return;
  }

  const transaction = state.tr;
  const selection = Selection.near(state.doc.resolve(windowPosition.pos + 1));

  transaction.setMeta(windowEditingKey, { id, returnSelection: state.selection.getBookmark() });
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
  transaction.setSelection(editing.returnSelection.resolve(state.doc));

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export const renameStoryWindow = (editor: Editor, title: string): void => {
  const { state, view } = editor;

  const editing = windowEditingKey.getState(state);
  const windowPositions = getWindowPositions(state.doc);

  const windowPosition = windowPositions.find(({ attrs }) => {
    return attrs.id === editing?.id;
  });

  const nextTitle = title.trim();

  if (!editor.isEditable || !windowPosition) {
    return;
  }

  if (!nextTitle || nextTitle === windowPosition.attrs.title) {
    return;
  }

  const transaction = closeHistory(state.tr);

  transaction.setNodeAttribute(windowPosition.pos, 'title', nextTitle);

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

  const windowPosition = windowPositions.find(({ attrs }) => {
    return attrs.id === id;
  });

  if (!editor.isEditable || !windowPosition) {
    return;
  }

  const actionParts = readActionParts(state.doc);

  const references = actionParts.filter(({ attrs }) => {
    return attrs.type === 'openWindow' && attrs.windowId === id;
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

  const windowEnd = windowPosition.pos + windowPosition.node.nodeSize;

  transaction.delete(windowPosition.pos, windowEnd);
  transaction.setMeta(windowRemoval, true);

  view.dispatch(transaction);
  view.focus();
};
