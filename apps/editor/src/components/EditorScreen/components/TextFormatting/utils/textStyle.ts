import { Mark, type Editor } from '@tiptap/core';

import { assertTextStyleAttributes } from '@active-book/book-builder/content';

import { resetTextFormatting } from './commands';
import { getEditorPresetStyles, textStyleDecorations } from './textStyleDecorations';

const htmlAttribute = 'data-book-text-style';

const readInlineStyle = (element: HTMLElement, editor: Editor | undefined) => {
  const source = element.getAttribute(htmlAttribute);

  if (!source) {
    return false;
  }

  try {
    const attrs: unknown = JSON.parse(source);

    assertTextStyleAttributes(attrs, 'textStyle');

    if (attrs.presetId !== null) {
      if (!editor || !Object.hasOwn(getEditorPresetStyles(editor), attrs.presetId)) {
        return false;
      }
    }

    return attrs;
  } catch {
    // Keep the text when an HTML fragment carries unsupported style data.
    return false;
  }
};

export const TextStyle = Mark.create({
  name: 'textStyle',

  addAttributes() {
    return {
      presetId: {
        default: null,
        rendered: false,
        parseHTML: () => null,
      },
      overrides: {
        default: {},
        rendered: false,
        parseHTML: () => null,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: `span[${htmlAttribute}]`,
        getAttrs: (element) => readInlineStyle(element, this.editor),
      },
    ];
  },

  renderHTML({ mark }) {
    const { presetId, overrides } = mark.attrs;
    const attrs = { presetId, overrides };

    return [
      'span',
      { [htmlAttribute]: JSON.stringify(attrs) },
      0,
    ];
  },

  addProseMirrorPlugins() {
    return [textStyleDecorations(this.editor)];
  },

  addKeyboardShortcuts() {
    return {
      'Mod-\\': () => resetTextFormatting(this.editor),
    };
  },
});
