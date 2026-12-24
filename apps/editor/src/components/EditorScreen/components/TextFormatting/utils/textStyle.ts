import { Mark } from '@tiptap/core';

import {
  assertTextStyleOverrides,
  getInlineTextStyle,
} from '@root/packages/book-builder/src/content/textStyle';

import { resetTextFormatting } from './commands';

const htmlAttribute = 'data-book-text-style';

const readInlineStyle = (element: HTMLElement) => {
  const source = element.getAttribute(htmlAttribute);

  if (!source) {
    return false;
  }

  try {
    const overrides: unknown = JSON.parse(source);

    assertTextStyleOverrides(overrides, 'textStyle.overrides');

    return { overrides };
  } catch {
    // Keep the text when an HTML fragment carries unsupported style data.
    return false;
  }
};

export const TextStyle = Mark.create({
  name: 'textStyle',

  addAttributes() {
    return {
      overrides: {
        default: null,
        rendered: false,
        // The parse rule validates the JSON attribute before creating a mark.
        parseHTML: () => null,
      },
    };
  },

  parseHTML() {
    return [{ tag: `span[${htmlAttribute}]`, getAttrs: readInlineStyle }];
  },

  renderHTML({ mark }) {
    const { overrides } = mark.attrs;

    const {
      color,
      backgroundColor,
      fontSize,
      fontFamily,
    } = getInlineTextStyle(overrides);

    const declarations = [];

    if (color) {
      declarations.push(`color: ${color}`);
    }

    if (backgroundColor) {
      declarations.push(`background-color: ${backgroundColor}`);
    }

    if (fontSize) {
      declarations.push(`font-size: ${fontSize}`);
    }

    if (fontFamily) {
      declarations.push(`font-family: ${fontFamily}`);
    }

    return [
      'span',

      {
        [htmlAttribute]: JSON.stringify(overrides),
        style: declarations.join('; '),
      },

      0,
    ];
  },

  addKeyboardShortcuts() {
    return {
      'Mod-\\': () => resetTextFormatting(this.editor),
    };
  },
});
