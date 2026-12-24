import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

import type { BookTextStyleAttributes } from '@active-book/types';

import {
  getInlineTextStyle,
  resolveTextStyle,
  type TextPresetStyles,
} from '@active-book/book-builder/content/textStyle';

const catalogs = new WeakMap<Editor, TextPresetStyles>();
const decorationKey = new PluginKey<DecorationSet>('bookTextStyle');

export const getEditorPresetStyles = (editor: Editor): TextPresetStyles => {
  return catalogs.get(editor) ?? {};
};

export const setEditorPresetStyles = (editor: Editor, catalog: TextPresetStyles) => {
  catalogs.set(editor, catalog);

  const transaction = editor.state.tr.setMeta(decorationKey, true);

  editor.view.dispatch(transaction);
};

const createDecorations = (doc: Node, presets: TextPresetStyles): DecorationSet => {
  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (!node.isInline) {
      return;
    }

    const mark = node.marks.find(({ type }) => type.name === 'textStyle');

    if (!mark) {
      return;
    }

    const { presetId, overrides } = mark.attrs;
    const attrs: BookTextStyleAttributes = { presetId, overrides };
    const resolved = resolveTextStyle(attrs, presets);
    const marks = new Set(node.marks.map(({ type }) => type.name));
    const css = getInlineTextStyle(resolved, marks);

    const declarations = Object.entries(css)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => {
        const property = key.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

        return `${property}: ${value}`;
      });

    const attributes: Record<string, string> = {
      nodeName: 'span',
      'data-book-resolved-style': '',
      style: declarations.join('; '),
    };

    if (resolved.motion) {
      attributes['data-book-text-motion'] = resolved.motion;
    }

    decorations.push(Decoration.inline(pos, pos + node.nodeSize, attributes));
  });

  return DecorationSet.create(doc, decorations);
};

export const textStyleDecorations = (editor: Editor) => new Plugin({
  key: decorationKey,
  state: {
    init: (_, { doc }) => createDecorations(doc, getEditorPresetStyles(editor)),
    apply: (transaction, previous: DecorationSet) => {
      if (transaction.docChanged || transaction.getMeta(decorationKey)) {
        return createDecorations(transaction.doc, getEditorPresetStyles(editor));
      }

      return previous;
    },
  },
  props: {
    decorations: (state) => decorationKey.getState(state),
  },
});
