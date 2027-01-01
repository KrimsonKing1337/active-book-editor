import type { Editor, JSONContent } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';

import {
  type BookDocument,
  type BookPage,
  defaultBookAppearance,
} from '@active-book/book-builder/book';
import { assertContentDocument } from '@active-book/book-builder/content';

export const createEmptyDocument = (): JSONContent => {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
      },
    ],
  };
};

export const createPage = (): BookPage => {
  return {
    id: crypto.randomUUID(),
    document: createEmptyDocument(),
  };
};

export const createEmptyBook = (): BookDocument => {
  const page = createPage();

  return {
    type: 'book',
    appearance: { ...defaultBookAppearance },
    textPresets: [],
    effectFolders: [],
    pages: [page],
    effects: [],
  };
};

/** A fresh plugin state intentionally clears undo/redo when changing pages or projects. */
export const replaceEditorDocument = (editor: Editor, document: JSONContent): void => {
  assertContentDocument(document);

  const state = EditorState.create({
    schema: editor.schema,
    doc: editor.schema.nodeFromJSON(document),
    plugins: editor.state.plugins,
  });

  editor.view.updateState(state);

  const emittingTransaction = {
    editor,
    transaction: state.tr,
    appendedTransactions: [],
  };

  const emittingSelectionUpdate = {
    editor,
    transaction: state.tr,
  };

  editor.emit('transaction', emittingTransaction);
  editor.emit('selectionUpdate', emittingSelectionUpdate);
};
