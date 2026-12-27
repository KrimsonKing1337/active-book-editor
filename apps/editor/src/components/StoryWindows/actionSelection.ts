
import type { Range } from '@tiptap/core';
import type { Mark, Node } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';

import { getMarkRange } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

import type { BookTextActionAttributes } from '@active-book/types';

export type ActionSelection = {
  range: Range;
  action?: BookTextActionAttributes;
};

export const readActionSelection = ({
  doc,
  schema,
  selection,
}: EditorState): ActionSelection | null => {
  if (!(selection instanceof TextSelection)) {
    return null;
  }

  const {
    $from,
    $to,
    from,
    to,
  } = selection;
  const type = schema.marks.textAction;
  const blockType = $from.parent.type.name;
  const insideTextBlock = blockType === 'paragraph' || blockType === 'heading';

  if (!type || !$from.sameParent($to) || !insideTextBlock || $from.node(1).type.name === 'storyWindow') {
    return null;
  }

  const range = getMarkRange($from, type);

  if (range && from >= range.from && to <= range.to) {
    const node = doc.nodeAt(range.from);
    const mark = node && type.isInSet(node.marks);

    if (mark) {
      return { range, action: mark.attrs as BookTextActionAttributes };
    }
  }

  if (selection.empty || !doc.textBetween(from, to).trim()) {
    return null;
  }

  let blocked = false;

  doc.nodesBetween(from, to, (node) => {
    if (node.isInline) {
      const hasConflict = node.marks.some(({ type }) => {
        return type.name === 'link' || type.name === 'code' || type.name === 'textAction';
      });

      blocked ||= hasConflict;
    }
  });

  if (blocked) {
    return null;
  }

  return { range: { from, to } };
};

type ActionRunPart = {
  from: number;
  to: number;
  mark: Mark;
  attrs: BookTextActionAttributes;
};

export const readActionParts = (doc: Node): ActionRunPart[] => {
  const parts: ActionRunPart[] = [];

  doc.descendants((node, pos) => {
    if (node.type.name === 'storyWindow') {
      return false;
    }

    const mark = node.marks.find(({ type }) => type.name === 'textAction');

    if (mark) {
      parts.push({
        from: pos,
        to: pos + node.nodeSize,
        mark,
        attrs: mark.attrs as BookTextActionAttributes,
      });
    }
  });

  return parts;
};
