import type { Command, Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Mark } from '@tiptap/pm/model';

import type { BookTextStyleAttributes, BookTextStyleOverrides } from '@active-book/types';

import {
  type TextPresetStyles,
  resolveTextStyle,
} from '@active-book/book-builder/content/textStyle';

export type InlineStylePatch = {
  [K in keyof BookTextStyleOverrides]?: BookTextStyleOverrides[K] | undefined;
};

export const readTextStyle = (marks: readonly Mark[]): BookTextStyleAttributes => {
  const mark = marks.find(({ type }) => type.name === 'textStyle');

  return {
    presetId: mark?.attrs.presetId ?? null,
    overrides: mark?.attrs.overrides ?? {},
  };
};

const hasStyle = ({ presetId, overrides }: BookTextStyleAttributes): boolean => {
  return presetId !== null || Object.keys(overrides).length > 0;
};

export const startFormattingHistory: Command = ({ tr }) => {
  closeHistory(tr);

  return true;
};

type UpdateTextStyle = (attrs: BookTextStyleAttributes) => BookTextStyleAttributes;

const updateTextStyle = (update: UpdateTextStyle): Command => {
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

      const attrs = update(readTextStyle(marks));

      if (!hasStyle(attrs)) {
        tr.removeStoredMark(type);
      } else {
        tr.addStoredMark(type.create(attrs));
      }

      return true;
    }

    tr.doc.nodesBetween(from, to, (node, position) => {
      if (!node.isInline) {
        return;
      }

      const attrs = update(readTextStyle(node.marks));

      const start = Math.max(position, from);
      const end = Math.min(position + node.nodeSize, to);

      if (!hasStyle(attrs)) {
        tr.removeMark(start, end, type);
      } else {
        tr.addMark(start, end, type.create(attrs));
      }
    });

    return true;
  };
};

export const applyInlineStyle = (patch: InlineStylePatch): Command => {
  return updateTextStyle((attrs) => {
    const updated = {
      ...attrs.overrides,
      ...patch,
    };

    const entries = Object.entries(updated);
    const definedEntries = entries.filter(([, value]) => value !== undefined);
    const overrides = Object.fromEntries(definedEntries);

    return {
      ...attrs,
      overrides,
    };
  });
};

export const applyTextPreset = (presetId: string): Command => {
  return updateTextStyle((attrs) => {
    return {
      ...attrs,
      presetId,
    };
  });
};

export const detachTextPreset = (presets: TextPresetStyles): Command => {
  return updateTextStyle((attrs) => {
    const overrides = resolveTextStyle(attrs, presets);

    return {
      presetId: null,
      overrides,
    };
  });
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
