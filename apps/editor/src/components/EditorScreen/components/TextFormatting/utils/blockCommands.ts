import type { Command } from '@tiptap/core';
import type { EditorState } from '@tiptap/pm/state';

import {
  type ListKind,
  readListSelection,
  selectedTextBlocks,
} from './blockSelection';

export type TextBlockKind = 'paragraph' | 'h1' | 'h2';

export const allowsHeading = (state: EditorState, pos: number): boolean => {
  const parent = state.doc.resolve(pos);

  return parent.parent.type.name !== 'listItem' || parent.index() !== 0;
};

export const setTextBlockKind = (kind: TextBlockKind): Command => {
  return ({
    state,
    tr,
    dispatch,
  }) => {
    const { paragraph, heading } = state.schema.nodes;

    const shouldMakeHeading = kind !== 'paragraph';
    const blocks = selectedTextBlocks(state);

    const cantHeading = blocks.some(({ pos }) => !allowsHeading(state, pos));

    if (!blocks.length || (shouldMakeHeading && cantHeading)) {
      return false;
    }

    if (!dispatch) {
      return true;
    }

    for (const { node, pos } of blocks) {
      const { textAlign } = node.attrs;

      if (!shouldMakeHeading) {
        if (node.type !== paragraph) {
          tr.setNodeMarkup(pos, paragraph, { textAlign });
        }

        continue;
      }

      let level = 1;

      if (kind === 'h2') {
        level = 2;
      }

      if (node.type !== heading || node.attrs.level !== level) {
        tr.setNodeMarkup(pos, heading, { level, textAlign });
      }
    }

    return true;
  };
};

export const toggleTextList = (kind: ListKind): Command => {
  return ({
    state,
    chain,
    commands,
  }) => {
    const selection = readListSelection(state);

    if (!selection) {
      return false;
    }

    if (selection.kind) {
      return commands.toggleList(kind, 'listItem', true);
    }

    const list = chain();

    // Items start with paragraphs. Convert selected headings in the same transaction.
    list.command(setTextBlockKind('paragraph'));
    list.toggleList(kind, 'listItem', true);

    return list.run();
  };
};
