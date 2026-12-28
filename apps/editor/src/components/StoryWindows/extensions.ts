import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { SelectionBookmark } from '@tiptap/pm/state';

import {
  Extension,
  Mark,
  Node,
} from '@tiptap/core';

import { closeHistory, isHistoryTransaction } from '@tiptap/pm/history';
import { Slice } from '@tiptap/pm/model';

import {
  Plugin,
  PluginKey,
  NodeSelection,
  Selection,
  TextSelection,
} from '@tiptap/pm/state';

import { Decoration, DecorationSet } from '@tiptap/pm/view';

import {
  documentReplacement,
  getWindowPositions,
  selectedStoryWindow,
  windowRemoval,
} from './windowNodes';

export const TextAction = Mark.create({
  name: 'textAction',
  excludes: 'textAction link',
  inclusive: false,

  addAttributes() {
    return {
      id: { isRequired: true, rendered: false },
      type: { isRequired: true, rendered: false },
      windowId: { default: undefined, rendered: false },
      effectId: { default: undefined, rendered: false },
      command: { default: undefined, rendered: false },
    };
  },

  // Clipboard HTML carries formatting, without page-local actions or definition IDs.
  renderHTML() {
    return [
      'span',
      { 'data-text-action': '' },
      0,
    ];
  },
});

export const StoryWindow = Node.create({
  name: 'storyWindow',
  content: '(paragraph | heading | bulletList | orderedList | image | video | carousel)+',
  defining: true,
  isolating: true,
  selectable: false,

  addAttributes() {
    return {
      id: { isRequired: true, rendered: false },
      title: { isRequired: true, rendered: false },
    };
  },

  renderHTML() {
    return [
      'section',
      { 'data-story-window': '' },
      0,
    ];
  },
});

type WindowEditing = {
  id: string;
  returnSelection: SelectionBookmark;
};

export const windowEditingKey = new PluginKey<WindowEditing | null>('storyWindowEditing');

type WindowEdit = {
  before: ProseMirrorNode;
  after: ProseMirrorNode;
  id: string;
};

const preservesHiddenBlocks = ({
  before,
  after,
  id,
}: WindowEdit): boolean => {
  if (before.childCount !== after.childCount) {
    return false;
  }

  for (let index = 0; index < before.childCount; index += 1) {
    const previous = before.child(index);
    const next = after.child(index);

    const isEditedWindow = previous.type.name === 'storyWindow' && previous.attrs.id === id;

    if (isEditedWindow) {
      if (next.type !== previous.type || next.attrs.id !== id) {
        return false;
      }
    } else if (!previous.eq(next)) {
      return false;
    }
  }

  return true;
};

export const StoryWindowEditing = Extension.create({
  name: 'storyWindowEditing',

  addKeyboardShortcuts() {
    const deleteSelectedBlock = () => {
      const { selection } = this.editor.state;

      const isEditable = this.editor.isEditable;
      const isNodeSelection = selection instanceof NodeSelection;

      if (!isEditable || !isNodeSelection) {
        return false;
      }

      if (!selectedStoryWindow(selection)) {
        return false;
      }

      return this.editor.commands.command(({ tr, commands }) => {
        closeHistory(tr);

        return commands.deleteSelection();
      });
    };

    return {
      Backspace: deleteSelectedBlock,
      Delete: deleteSelectedBlock,
      'Mod-a': () => {
        const { state, view } = this.editor;

        const windowPositions = getWindowPositions(state.doc);

        if (!windowPositions.length) {
          return false;
        }

        const editing = windowEditingKey.getState(state);

        const visibleWindow = windowPositions.find(({ attrs }) => {
          return attrs.id === editing?.id;
        });

        let start = 0;
        let end = windowPositions[0].pos;

        if (visibleWindow) {
          start = visibleWindow.pos + 1;
          end = visibleWindow.pos + visibleWindow.node.nodeSize - 1;
        }

        const first = Selection.findFrom(state.doc.resolve(start), 1, true);
        const last = Selection.findFrom(state.doc.resolve(end), -1, true);

        if (!first || !last) {
          return true;
        }

        const isWithinBounds = first.from >= start && last.to <= end;
        const isValidRange = first.from <= last.to;

        if (isWithinBounds && isValidRange) {
          const selection = TextSelection.create(state.doc, first.from, last.to);

          view.dispatch(state.tr.setSelection(selection));
        }

        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<WindowEditing | null>({
        key: windowEditingKey,
        state: {
          init: () => null,
          apply(...args) {
            const [
              transaction,
              editing,
              previous,
            ] = args;

            const next: WindowEditing | null | undefined = transaction.getMeta(windowEditingKey);

            if (next !== undefined) {
              return next;
            }

            if (transaction.getMeta(documentReplacement)) {
              return null;
            }

            const window = selectedStoryWindow(transaction.selection);

            if (!window) {
              return null;
            }

            const id: string = window.attrs.id;

            if (editing?.id === id) {
              const returnSelection = editing.returnSelection.map(transaction.mapping);

              return { id, returnSelection };
            }

            if (isHistoryTransaction(transaction)) {
              const previousBookmark = editing?.returnSelection ?? previous.selection.getBookmark();
              const returnSelection = previousBookmark.map(transaction.mapping);

              return { id, returnSelection };
            }

            return null;
          },
        },
        appendTransaction(...args) {
          const [
            transactions,
            _,
            next,
          ] = args;

          const hasCreatedWindow = transactions.some((transactionCur) => {
            const meta = transactionCur.getMeta(windowEditingKey);

            return transactionCur.docChanged && meta;
          });

          if (hasCreatedWindow) {
            // The first keystroke inside the new window must be a separate undo step.
            return closeHistory(next.tr);
          }
        },
        filterTransaction(transaction, state) {
          const isWindowRemoval = transaction.getMeta(windowRemoval);
          const isDocumentReplacement = transaction.getMeta(documentReplacement);

          if (!transaction.docChanged || isHistoryTransaction(transaction)) {
            return true;
          }

          if (isWindowRemoval || isDocumentReplacement) {
            return true;
          }

          const editing = windowEditingKey.getState(state);

          if (editing) {
            // ProseMirror can fit unsupported pasted or inserted blocks into a hidden parent.
            return preservesHiddenBlocks({
              before: state.doc,
              after: transaction.doc,
              id: editing.id,
            });
          }

          const previousWindows = getWindowPositions(state.doc);

          if (!previousWindows.length) {
            return true;
          }

          const windowPositions = getWindowPositions(transaction.doc);

          const ids = windowPositions.map(({ attrs }) => attrs.id);
          const remainingWindowIds = new Set(ids);

          return previousWindows.every(({ attrs }) => remainingWindowIds.has(attrs.id));
        },
        props: {
          transformCopied(slice) {
            const node = slice.content.firstChild;

            const hasSingleChild = slice.content.childCount === 1;
            const isStoryWindow = node?.type.name === 'storyWindow';
            const hasOpenBoundaries = slice.openStart > 0 && slice.openEnd > 0;

            const isPartialWindow = hasSingleChild && isStoryWindow && hasOpenBoundaries;

            if (isPartialWindow) {
              return new Slice(node.content, slice.openStart - 1, slice.openEnd - 1);
            }

            return slice;
          },
          attributes(state): Record<string, string> {
            if (windowEditingKey.getState(state)) {
              return { 'data-editing-story-window': '' };
            }

            return {};
          },
          decorations(state) {
            const editing = windowEditingKey.getState(state);

            if (!editing) {
              return DecorationSet.empty;
            }

            const windowPositions = getWindowPositions(state.doc);

            const windowPosition = windowPositions.find(({ attrs }) => {
              return attrs.id === editing.id;
            });

            if (!windowPosition) {
              return DecorationSet.empty;
            }

            const end = windowPosition.pos + windowPosition.node.nodeSize;
            const decoration = Decoration.node(windowPosition.pos, end, { 'data-story-window-visible': '' });

            return DecorationSet.create(state.doc, [decoration]);
          },
        },
      }),
    ];
  },
});
