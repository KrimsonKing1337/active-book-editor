import type { Command, Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Mark } from '@tiptap/pm/model';

import type { BookTextStyle } from '@active-book/types';

type InlineStylePatch = {
  [K in keyof BookTextStyle]?: BookTextStyle[K] | null;
};

export const readOverrides = (marks: readonly Mark[]): BookTextStyle => {
  const mark = marks.find(({ type }) => type.name === 'textStyle');
  const overrides: BookTextStyle | undefined = mark?.attrs.overrides;

  return overrides ?? {};
};

const mergeOverrides = (overrides: BookTextStyle, patch: InlineStylePatch): BookTextStyle => {
  const combined = {
    ...overrides,
    ...patch,
  };

  const entries = Object.entries(combined).filter(([, value]) => value != null);

  return Object.fromEntries(entries);
};

export const startFormattingHistory: Command = ({ tr }) => {
  closeHistory(tr);

  return true;
};

export const applyInlineStyle = (patch: InlineStylePatch): Command => {
  return ({
    tr,
    state,
    dispatch,
  }) => {
    if (!dispatch) {
      return true;
    }

    const type = state.schema.marks.textStyle;

    const {
      from,
      to,
      empty,
      $from,
    } = tr.selection;

    if (empty) {
      if (!$from.parent.inlineContent) {
        return false;
      }

      const marks = tr.storedMarks ?? $from.marks();

      const excludesStyle = marks.some((markCur) => {
        return markCur.type.excludes(type) && markCur.type !== type;
      });

      if (excludesStyle) {
        return false;
      }

      const overrides = mergeOverrides(readOverrides(marks), patch);

      if (Object.keys(overrides).length === 0) {
        tr.removeStoredMark(type);
      } else {
        tr.addStoredMark(type.create({ overrides }));
      }

      return true;
    }

    tr.doc.nodesBetween(from, to, (node, position) => {
      if (!node.isInline) {
        return;
      }

      const overrides = mergeOverrides(readOverrides(node.marks), patch);

      const start = Math.max(position, from);
      const end = Math.min(position + node.nodeSize, to);

      if (Object.keys(overrides).length === 0) {
        tr.removeMark(start, end, type);
      } else {
        tr.addMark(start, end, type.create({ overrides }));
      }
    });

    return true;
  };
};

export const resetTextFormatting = (editor: Editor): boolean => {
  const chain = editor.chain();

  chain.command(startFormattingHistory);
  chain.unsetMark('bold');
  chain.unsetMark('italic');
  chain.unsetMark('underline');
  chain.unsetMark('strike');
  chain.unsetMark('textStyle');

  return chain.run();
};
