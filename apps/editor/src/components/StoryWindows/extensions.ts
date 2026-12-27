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
  Selection,
  TextSelection,
} from '@tiptap/pm/state';

import { Decoration, DecorationSet } from '@tiptap/pm/view';

import {
  documentReplacement,
  getWindowPositions,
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
      windowId: { isRequired: true, rendered: false },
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
  content: '(paragraph | heading | bulletList | orderedList)+',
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
  back: SelectionBookmark;
};

export const windowEditingKey = new PluginKey<WindowEditing | null>('storyWindowEditing');

type WindowEdit = {
  before: ProseMirrorNode;
  after: ProseMirrorNode;
  id: string;
};

const keepsHiddenBlocks = ({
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
    const isEdited = previous.type.name === 'storyWindow' && previous.attrs.id === id;

    if (isEdited) {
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
    return {
      'Mod-a': () => {
        const { state, view } = this.editor;
        const windows = getWindowPositions(state.doc);

        if (!windows.length) {
          return false;
        }

        const editing = windowEditingKey.getState(state);
        const visibleWindow = windows.find(({ attrs }) => attrs.id === editing?.id);
        let start = 0;
        let end = windows[0].pos;

        if (visibleWindow) {
          start = visibleWindow.pos + 1;
          end = visibleWindow.pos + visibleWindow.node.nodeSize - 1;
        }

        const first = Selection.findFrom(state.doc.resolve(start), 1, true);
        const last = Selection.findFrom(state.doc.resolve(end), -1, true);

        if (first && last && first.from <= last.to) {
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

            const { $from, $to } = transaction.selection;

            if ($from.depth < 2 || $to.depth < 2) {
              return null;
            }

            const window = $from.node(1);

            if (window.type.name !== 'storyWindow' || $to.node(1) !== window) {
              return null;
            }

            const id: string = window.attrs.id;

            if (editing?.id === id) {
              return { id, back: editing.back.map(transaction.mapping) };
            }

            if (isHistoryTransaction(transaction)) {
              const back = editing?.back ?? previous.selection.getBookmark();

              return { id, back: back.map(transaction.mapping) };
            }

            return null;
          },
        },
        appendTransaction(...args) {
          const [
            transactions, , next,
          ] = args;
          const createdWindow = transactions.some((transaction) => {
            return transaction.docChanged && transaction.getMeta(windowEditingKey);
          });

          if (createdWindow) {
            // The first keystroke inside the new window must be a separate undo step.
            return closeHistory(next.tr);
          }
        },
        filterTransaction(transaction, state) {
          if (!transaction.docChanged || transaction.getMeta(windowRemoval) ||
              transaction.getMeta(documentReplacement) || isHistoryTransaction(transaction)) {
            return true;
          }

          const editing = windowEditingKey.getState(state);

          if (editing) {
            // ProseMirror can fit unsupported pasted or inserted blocks into a hidden parent.
            return keepsHiddenBlocks({
              before: state.doc,
              after: transaction.doc,
              id: editing.id,
            });
          }

          const previous = getWindowPositions(state.doc);

          if (!previous.length) {
            return true;
          }

          const ids = new Set(getWindowPositions(transaction.doc).map(({ attrs }) => attrs.id));

          return previous.every(({ attrs }) => ids.has(attrs.id));
        },
        props: {
          transformCopied(slice) {
            const node = slice.content.firstChild;
            const isOpenWindow = slice.content.childCount === 1 && node?.type.name === 'storyWindow' &&
              slice.openStart > 0 && slice.openEnd > 0;

            if (isOpenWindow) {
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

            const target = getWindowPositions(state.doc).find(({ attrs }) => attrs.id === editing.id);

            if (!target) {
              return DecorationSet.empty;
            }

            const end = target.pos + target.node.nodeSize;
            const decoration = Decoration.node(target.pos, end, { 'data-story-window-visible': '' });

            return DecorationSet.create(state.doc, [decoration]);
          },
        },
      }),
    ];
  },
});
