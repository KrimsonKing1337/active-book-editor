import type { Editor } from '@tiptap/core';
import {
  type Fragment,
  type Mark,
  type Node,
  DOMSerializer,
} from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

import type { BookTextStyleAttributes } from '@active-book/types';

import {
  type TextPresetStyles,
  getInlineTextStyle,
  resolveTextStyle,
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

    const marks = node.marks.map(({ type }) => type.name);
    const marksSet = new Set(marks);

    const css = getInlineTextStyle(resolved, marksSet);

    const declarations = Object.entries(css)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => {
        const property = key.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

        return `${property}: ${value}`;
      });

    const style = declarations.join('; ');

    const attributes: Record<string, string> = {
      nodeName: 'span',
      'data-book-resolved-style': '',
      style,
    };

    if (resolved.motion) {
      attributes['data-book-text-motion'] = resolved.motion;
    }

    decorations.push(Decoration.inline(pos, pos + node.nodeSize, attributes));
  });

  return DecorationSet.create(doc, decorations);
};

// The editor view resolves preset styles through decorations, which are not serialized on copy.
const createClipboardSerializer = (editor: Editor) => ({
  serializeFragment(fragment: Fragment, options?: { document?: Document }) {
    const serializer = DOMSerializer.fromSchema(editor.schema);
    const presets = getEditorPresetStyles(editor);
    const ownerDocument = options?.document ?? document;

    const marks = {
      ...serializer.marks,
      textStyle: (mark: Mark, inline: boolean) => {
        const spec = serializer.marks.textStyle(mark, inline);
        const rendered = DOMSerializer.renderSpec(ownerDocument, spec);
        const span = rendered.dom as HTMLElement;

        const { presetId, overrides } = mark.attrs;
        const attrs: BookTextStyleAttributes = { presetId, overrides };
        const resolved = resolveTextStyle(attrs, presets);
        const css = getInlineTextStyle(resolved);

        // Preserve the ordinary inline styling that was serialized before text presets.
        span.style.color = css.color ?? '';
        span.style.backgroundColor = css.backgroundColor ?? '';
        span.style.fontSize = css.fontSize ?? '';
        span.style.fontFamily = css.fontFamily ?? '';

        return rendered;
      },
    };

    const clipboardSerializer = new DOMSerializer(serializer.nodes, marks);

    return clipboardSerializer.serializeFragment(fragment, options);
  },
});

export const textStyleDecorations = (editor: Editor) => new Plugin({
  key: decorationKey,
  state: {
    init: (_, { doc }) => {
      return createDecorations(doc, getEditorPresetStyles(editor));
    },
    apply: (transaction, previous: DecorationSet) => {
      if (transaction.docChanged || transaction.getMeta(decorationKey)) {
        return createDecorations(transaction.doc, getEditorPresetStyles(editor));
      }

      return previous;
    },
  },
  props: {
    clipboardSerializer: createClipboardSerializer(editor),
    decorations: (state) => {
      return decorationKey.getState(state);
    },
  },
});
